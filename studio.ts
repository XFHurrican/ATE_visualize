import * as T from 'three'

// Softboxes are visible only in reflections. No network HDR assets are required.
export function studio(scene:T.Scene,renderer:T.WebGLRenderer){
 const room=new T.Scene()
 room.background=new T.Color(0x303746)
 const card=new T.PlaneGeometry(1,1)
 function box(x:number,y:number,z:number,w:number,h:number,power:number,color=0xffffff){
   const lamp=new T.Mesh(card,new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)}))
   lamp.scale.set(w,h,1);lamp.position.set(x,y,z);lamp.lookAt(0,0,0);room.add(lamp)
 }
 box(-4,7,4,9,6,3.2,0xfff6ec)
 box(5,3,0,1.4,8,4,0xe2ecff)
 box(-6,1,-1,3,8,2.2,0xdceaff)
 box(1,5,-6,10,2,3.6,0xc8dcff)
 box(-1,-5,0,14,14,.29,0xc7d2de)
 box(-3,-1,6,2,8,2)
 box(3,1,7,1,6,1.4)
 const pm=new T.PMREMGenerator(renderer)
 scene.environment=pm.fromScene(room,.012).texture
 room.children.forEach(o=>((o as T.Mesh).material as T.Material).dispose())
 card.dispose();pm.dispose()
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.96
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 const key=new T.DirectionalLight(0xfff3e6,2.45)
 key.position.set(-6,12,8);key.target.position.set(-2,2,0)
 key.castShadow=true
 const res=matchMedia('(pointer:coarse)').matches?1024:2048
 key.shadow.mapSize.set(res,res)
 Object.assign(key.shadow.camera,{left:-9,right:9,top:8,bottom:-8,near:.5,far:30})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.normalBias=.01;key.shadow.bias=-.00016;key.shadow.radius=5
 scene.environmentIntensity=.64
 const fill=new T.DirectionalLight(0xd4e5ff,1.08);fill.position.set(7,3,4)
 const rim=new T.DirectionalLight(0xc6deff,3.55);rim.position.set(2,5,-7)
 scene.add(key.target,key,fill,rim)
 const floor=new T.Mesh(new T.PlaneGeometry(50,50),new T.ShadowMaterial({opacity:.062,depthWrite:false}))
 floor.position.y=-1.275;floor.rotation.x=-Math.PI/2;scene.add(floor);floor.receiveShadow=true
 const invalidate=()=>{renderer.shadowMap.needsUpdate=true}
 invalidate()
 return invalidate
}

// Local planar UVs keep the machining marks attached to moving panels.
function grainMap(){
 const data=new Uint8Array(512*512*4)
 let seed=79
 function rand(){seed=(seed*16807)%2147483647;return seed/2147483647-.5}
 for(let y=0;y<512;y++){
   const streak=rand()
   for(let x=0;x<512;x++){
     const i=(y*512+x)*4,g=rand()
     data[i]=data[i+1]=data[i+2]=Math.round(229+26*streak+22*g)
     data[i+3]=255
   }
 }
 const tex=new T.DataTexture(data,512,512)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true
 return tex
}
const grain=grainMap()
const finishes:Record<string,[string,number,number]>={
 'Satin aluminium':['#c3c6cd',.67,.43],
 'Machined steel':['#858b94',.78,.395],
 'Polished edge':['#dbe0e8',.88,.215],
 'Titanium':['#474d5a',.75,.37],
 'ENIG':['#ffbd54',.82,.28],
 'Soldermask':['#035038',.16,.36],
 'Masked copper':['#408557',.56,.33],
 'PBT':['#191b22',.09,.47],
 'Enamel':['#13458d',.28,.33],
}
export function finishPart(m:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>){
 const mat=m.material,style=finishes[mat.name]
 m.castShadow=m.receiveShadow=true
 if(!style)return
 mat.color.set(style[0]);mat.metalness=style[1];mat.roughness=style[2]
 if(!['Satin aluminium','Machined steel','Titanium'].includes(mat.name))return
 const {position:p,normal:n}=m.geometry.attributes
 const uv=new Float32Array(p.count*2)
 for(let i=0;i<p.count;i++){
   const side=Math.abs(n.getX(i))>.7,top=Math.abs(n.getY(i))>.7
   uv[2*i]=(side?p.getZ(i):p.getX(i))*.09
   uv[2*i+1]=(top?p.getZ(i):p.getY(i))*.44
 }
 m.geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
 mat.map=mat.roughnessMap=grain
}
