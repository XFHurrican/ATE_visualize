import {composite} from './composite'
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {studio} from './studio'
import {model,v,wire,powerWire,fixtures,type Kit,port,pins,type Net} from './model'
// Invert cubic ease-out to resume from the current separation, including a scrub.
const durationMs=1100
export function separation(from:number,elapsedMs:number){
 const remaining=Math.cbrt(1-from)-Math.max(0,elapsedMs)/durationMs
 return remaining<=0?1:1-remaining**3
}

// Keep the tube topology and GPU buffers while the control points move.
function bend(tube:T.TubeGeometry,path:T.Curve<T.Vector3>){
 const {tubularSegments:n,radialSegments:sides,radius}=tube.parameters
 const {position,normal}=tube.attributes
 const {normals,binormals}=path.computeFrenetFrames(n,false)
 const p=new T.Vector3(),dir=new T.Vector3()
 for(let i=0;i<=n;i++){
   path.getPointAt(i/n,p)
   for(let j=0;j<=sides;j++){
     const angle=2*Math.PI*j/sides,k=i*(sides+1)+j
     dir.copy(normals[i]).multiplyScalar(-Math.cos(angle)).addScaledVector(binormals[i],Math.sin(angle))
     normal.setXYZ(k,dir.x,dir.y,dir.z)
     position.setXYZ(k,p.x+radius*dir.x,p.y+radius*dir.y,p.z+radius*dir.z)
   }
 }
 normal.needsUpdate=position.needsUpdate=true
 tube.boundingSphere=tube.boundingBox=null
}
export function setup(el:HTMLElement,select:(i:number)=>void,progress:(percent:number)=>void){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(18,1,.1,160)
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 const smallGPU=matchMedia('(pointer:coarse)').matches
 const maxPixels=smallGPU?1100000:3000000
 el.append(renderer.domElement)
 const controls=new OrbitControls(cam,renderer.domElement)
 controls.enableDamping=true;controls.minDistance=2.8;controls.maxDistance=70
 const overlay=new T.Scene(),output=composite(renderer,scene,cam,overlay)
 const relight=studio(scene,renderer)
 function shadows(){output.invalidate();relight()}
 const {groups,cables,power,mount}=model(scene,shadows)
 let sites=fixtures.YZP.sites,kit:Kit="YZP"
 let site=0,net:Net='A',pe:Net='A',dps:Net='VCC'
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d')!,grad=ctx.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'white');grad.addColorStop(.2,'#ffffff88');grad.addColorStop(1,'#ffffff00');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 const texture=new T.CanvasTexture(canvas)
 for(const [x,w] of [[0,15],[0,12],[-8.46,6],[-8.46,5.2],[-8.46,4.5]]){
 const shadow=new T.Mesh(new T.PlaneGeometry(w,w*.73),new T.MeshBasicMaterial({map:texture,color:0,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.set(x,-1.27,0);scene.add(shadow)}
 function makeTrace(color:number){
 const circuit=new T.Group();overlay.add(circuit)
 const core=new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false,transparent:true,toneMapped:false})
 const halo=new T.MeshBasicMaterial({color,depthTest:false,depthWrite:false,transparent:true,toneMapped:false,opacity:.17,blending:T.AdditiveBlending})
 const dash=new T.LineDashedMaterial({color,dashSize:.062,gapSize:.048,toneMapped:false,depthTest:false,transparent:true})
 const dots=Array.from({length:6},()=>{const m=new T.Sprite(new T.SpriteMaterial({map:texture,depthTest:false,blending:T.AdditiveBlending,color}));m.scale.setScalar(.29);m.renderOrder=5;overlay.add(m);return m})
 return {circuit,core,halo,dash,dots,route:new T.CurvePath<T.Vector3>(),tubes:[] as T.Mesh<T.TubeGeometry>[],lines:[] as T.Line[]}
 }
 const signal=makeTrace(0x28f5ff),supply=makeTrace(0xff962e)
 let f=0,focus=-1
 let playback:{from:number,start:number|null}|null=null
 function play(enabled:boolean){
   playback=enabled?{from:f===1?0:f,start:null}:null
 }
 function scrub(percent:number){
   playback=null
   explode(percent/100)
   progress(percent)
 }
 function explode(value:number){
 f=value;shadows()
 groups[2].position.z=2*f
 groups[8].position.z=2.36*f
 power.forEach((m,i)=>bend(m.geometry,powerWire(f,i)))
 groups[5].position.y=f*1.18;groups[6].position.y=f*2.25;groups[7].position.y=f*3.31
 cables.forEach((m,i)=>bend(m.geometry,new T.CatmullRomCurve3(wire(f,i))))
 draw(signal,pe);draw(supply,dps)
 el.dataset.gaps=net===pe?el.dataset.peGaps:el.dataset.dpsGaps
 el.dataset.net=(site+1)+'-'+net
 el.dataset.paths=[pe,dps].map(n=>(site+1)+'-'+n).join(',')
 if(focus>=0)frame(focus,false)
 }
 function draw(layer:ReturnType<typeof makeTrace>,net:Net){
 const {circuit,core,halo,dash}=layer
 let tubeIndex=0,lineIndex=0
 const route=layer.route=new T.CurvePath<T.Vector3>()
 const gaps:number[]=[]
 function segment(path:T.Curve<T.Vector3>,gap=false){
 if(gap){
 const delta=path.getPoint(1).sub(path.getPoint(0));gaps.push(delta.x,delta.y,delta.z)
 let line=layer.lines[lineIndex++]
 if(!line){
   line=new T.Line(new T.BufferGeometry(),dash)
   layer.lines.push(line);circuit.add(line)
 }
 line.visible=delta.lengthSq()>0
 if(!line.visible)return
 line.geometry.setFromPoints(path.getPoints(1))
 line.geometry.boundingSphere=null
 const distances=line.geometry.getAttribute('lineDistance')
 if(distances){distances.setX(1,delta.length());distances.needsUpdate=true}
 else line.computeLineDistances()
 }else for(const a of [core,halo]){
   // All networks start with two board segments and a flexible cable.
   const m=layer.tubes[tubeIndex++]
   if(m){m.visible=true;bend(m.geometry,path)}
   else{
     const tube=new T.Mesh(new T.TubeGeometry(path,path instanceof T.LineCurve3?1:48,a===core?.018:.058,7,false),a)
     layer.tubes.push(tube);circuit.add(tube)
   }
 }
 route.add(path)}
 const run=(...pts:T.Vector3[])=>pts.slice(1).forEach((p,i)=>segment(new T.LineCurve3(pts[i],p)))
 const gap=(a:T.Vector3,b:T.Vector3)=>segment(new T.LineCurve3(a,b),true)
 const local=(i:number,p:T.Vector3)=>p.add(groups[i].position)
 const points=sites[site].nets[net]
 const [px,pz]=points[0], [x,z]=points[points.length-1]
 const pin=v(px,3.84,pz),channel=pins.findIndex(n=>n===net)
 if(channel>=0){
   const id=site*3+channel,end=port(id),cable=new T.CatmullRomCurve3(wire(f,id))
   run(local(2,v(1.37,end.y,2.13)),local(2,v(1.37,end.y,.36)),local(2,end.clone()))
   segment(cable);run(cable.getPoint(1),pin)
   el.dataset.coax=String(cable.getPoint(0).distanceTo(local(2,end.clone())))
 }else{
   const ret=net==='GND'?1:0,y=.94+site*.54+ret*.15
   const lead=powerWire(f,site*2+ret)
   run(local(8,v(.12,y,2.29)),local(8,v(.12,y,1.1)),local(8,v(.357,y,1.1)))
   segment(lead);run(lead.getPoint(1),pin)
   el.dataset.power=String(lead.getPoint(0).distanceTo(local(8,v(.357,y,1.1)))+lead.getPoint(1).distanceTo(v(px,3.308,pz)))
 }
 const land=local(5,v(px,3.84,pz)),pad=local(5,v(x,4.04,z)),base=local(6,v(x,4.04,z)),tip=local(6,v(x,4.28,z)),ball=local(7,v(x,4.28,z))
 gap(pin,land);run(land,...points.map(([a,b])=>local(5,v(a,4.028,b))),pad)
 gap(pad,base);run(base,tip);gap(tip,ball);run(ball,local(7,v(x,kit==="YZP"?4.38:4.304,z)))
 for(;tubeIndex<layer.tubes.length;tubeIndex++)layer.tubes[tubeIndex].visible=false
 el.dataset[layer===signal?'peGaps':'dpsGaps']=JSON.stringify(gaps)

 }
 const targets=[v(-8.46,2,0),v(0,1.8,0),v(1.3,1.75,.5),v(2,2,1.6),v(0,3.84,0),v(0,4,0),v(0,4.18,0),v(0,4.4,0),v(.06,1.75,.55)]
 const widths=[10,12,7,6,4,8,3.8,3,7]
 let w=1,h=1,viewWidth=17.4
 function frame(i=-1,reset=true){
 if(reset){controls.enableDamping=false;controls.update();controls.enableDamping=true}
 shadows();focus=i;groups[1].visible=![2,3,4,8].includes(i)
 const distance=reset?(i<0?32:32*widths[i]/Math.min(viewWidth,viewWidth*h/w*1.48)):cam.position.distanceTo(controls.target)
 const dir=reset?v(i===2?1.2:i===8?.38:.54,i===5?.97:.43,1):cam.position.clone().sub(controls.target)
 const {x,z}=sites[site]
 if(i===6||i===7)targets[i].set(x,i===6?4.18:4.4,z)
 if(i===4){const [a,b]=sites[site].nets[net][0];targets[i].set(a,3.84,b)}
 const target=i<0?v(-2.2,2.78,0):targets[i].clone().add(groups[i].position)
 controls.target.copy(target);cam.position.copy(target).addScaledVector(dir.normalize(),distance)

 cam.updateProjectionMatrix();controls.update()}
 new ResizeObserver(()=>{
 w=Math.max(1,el.clientWidth);h=Math.max(1,el.clientHeight)
 renderer.setPixelRatio(Math.min(devicePixelRatio,smallGPU?1.5:2,Math.sqrt(maxPixels/(w*h))))
 renderer.setSize(w,h)
 viewWidth=Math.max(17.4,11.17*w/h)
 cam.aspect=w/h;cam.fov=T.MathUtils.radToDeg(2*Math.atan(viewWidth/cam.aspect/64));frame(focus,false)
 }).observe(el)
 frame()
 const ray=new T.Raycaster();let down=[0,0]
 el.onpointerdown=e=>{down=[e.clientX,e.clientY]}
 el.onclick=e=>{
 if(e.target!==renderer.domElement)return; if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
 const rect=el.getBoundingClientRect()
 ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/w*2-1,1-(e.clientY-rect.top)/h*2),cam)
 const hit=ray.intersectObjects([...groups.filter(g=>g.visible),...power])[0]
 if(hit)select(hit.object.userData.id)}
 const labels=Array.from(el.querySelectorAll<HTMLElement>('button[data-i]'))
 let phase='idle',debug=false,vector=false
 function animateTrace(layer:ReturnType<typeof makeTrace>,time:number){
   const isPE=layer===signal
   const fault=phase==='open'||phase==='short'
   const flowing=isPE?(debug?vector&&!fault:!fault):(phase!=='off'&&!(fault&&debug))
   const reverse=isPE?(phase==='sense'||(pe==='Y'&&(debug||phase==='idle'))):dps==='GND'
   layer.dots.forEach((m,i)=>{
     m.visible=layer.circuit.visible&&flowing
     if(m.visible)m.position.copy(layer.route.getPointAt(((reverse?-1:1)*time/(isPE?2600:3700)%1+1+i/6)%1))
   })
 }
 explode(.82);renderer.setAnimationLoop(t=>{
 if(playback){
   playback.start??=t
   const next=separation(playback.from,t-playback.start)
   explode(next)
   const percent=Math.floor(next*100)
   if(next===1)playback=null
   progress(percent)
 }
 controls.update()
 animateTrace(signal,t);animateTrace(supply,t)
 const used:number[]=[]
 labels.forEach(m=>{
 const i=Number(m.dataset.i),p=targets[i].clone().add(groups[i].position).project(cam)
 m.hidden=focus>=0||cam.position.distanceTo(controls.target)<24||(f<.43&&i===6)||(f<.25&&i===5)
 const y=(1-p.y)*h/2
 if(used.some(top=>Math.abs(y-top)<28))m.hidden=true
 if(!m.hidden)used.push(y)
 m.style.left=(p.x+1)*w/2+'px';m.style.top=(1-p.y)*h/2+'px'})
 output.render()})
 return {frame,play,scrub,channel(i:number,key:Net,signalNet:Net,next:Kit){
 if(kit!==next){kit=next;sites=fixtures[kit].sites;mount(kit)}
 site=i;net=key;pe=signalNet;dps=key==='GND'?'GND':'VCC';const s=sites[i];targets[7].set(s.x,4.4,s.z);targets[6].set(s.x,4.18,s.z);targets[4].set(s.nets[key][0][0],3.84,s.nets[key][0][1]);explode(f)},trace(on:boolean,state:string,inDebug:boolean,inVector:boolean){
   phase=state;debug=inDebug;vector=inVector
   signal.circuit.visible=supply.circuit.visible=on
   el.dataset.tracing=String(on)
 }}
}
