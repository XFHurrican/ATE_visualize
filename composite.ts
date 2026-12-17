import * as T from 'three'

// Use the opaque model's depth only. The two circuit overlays remain readable
// through the shell and never contribute artificial occlusion to the hardware.
export function composite(renderer:T.WebGLRenderer,scene:T.Scene,cam:T.PerspectiveCamera,overlay:T.Scene){
 const size=new T.Vector2()
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const compact=matchMedia('(pointer:coarse)').matches
 const gl=renderer.getContext() as WebGL2RenderingContext
 const supported:number[]=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES))
 const target=new T.WebGLRenderTarget(1,1,{
   type:hdr?T.HalfFloatType:T.UnsignedByteType,
   samples:supported.find(n=>n<=(compact?2:4))??0,depthTexture:new T.DepthTexture(1,1)
 })
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const pass=new T.ShaderMaterial({
   uniforms:{image:{value:target.texture},depthMap:{value:target.depthTexture},
     pixel:{value:new T.Vector2()},clip:{value:new T.Vector2(cam.near,cam.far)},focal:{value:1}},
   defines:{TAPS:compact?8:16},
   depthTest:false,depthWrite:false,
   vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:`varying vec2 st;
   uniform vec2 clip,pixel;
   uniform float focal;
   uniform sampler2D image,depthMap;
   float distanceAt(vec2 uv){
     float d=texture2D(depthMap,uv).x;
     return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
   }
   float slope(vec2 offset,float z){
     float a=distanceAt(st+offset)-z,b=z-distanceAt(st-offset);
     return abs(a)<abs(b)?a:b;
   }
   void main(){
     vec4 base=texture2D(image,st);
     float z=distanceAt(st);
     float shade=1.;
     if(z<clip.y*.96 && base.a>.01){
       float unit=z/focal;
       vec3 n=normalize(vec3(slope(vec2(pixel.x,0.),z),slope(vec2(0.,pixel.y),z),-unit));
       float start=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
       vec2 axis=vec2(cos(start),sin(start));
       float sum=0.;
       for(int i=0;i<TAPS;i++){
         float u=(float(i)+.5)/float(TAPS);
         vec2 offset=round(axis*(1.45+u*u*min(46.,.42/unit)));
         float dz=distanceAt(st+pixel*offset)-z;
         vec3 delta=vec3(offset*unit,dz);
         float len=length(delta);
         sum+=max(0.,dot(n,delta)/len-.065)*max(0.,1.-len/.56);
         axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
       }
       shade=exp(-3.7*sum/float(TAPS));
     }
     gl_FragColor=vec4(base.rgb/max(base.a,.001)*shade,base.a);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     gl_FragColor.rgb*=base.a;
   }`
 })
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),pass))
 // Cache the model between camera moves. Flowing dots need no new shadow pass.
 let dirty=true
 const previous=new T.Matrix4()
 return {
   invalidate(){dirty=true},
   render(){
     renderer.getDrawingBufferSize(size)
     if(target.width!==size.x||target.height!==size.y){
       target.setSize(size.x,size.y)
       pass.uniforms.pixel.value.set(1/size.x,1/size.y)
       pass.uniforms.focal.value=cam.projectionMatrix.elements[5]*size.y*.5
       dirty=true
     }
     cam.updateMatrixWorld()
     if(dirty||!previous.equals(cam.matrixWorld)){
       previous.copy(cam.matrixWorld)
       renderer.setRenderTarget(target)
       renderer.render(scene,cam)
       renderer.setRenderTarget(null)
       dirty=false
     }
     renderer.render(screen,ortho)
     renderer.autoClear=false
     renderer.render(overlay,cam)
     renderer.autoClear=true
   }
 }
}
