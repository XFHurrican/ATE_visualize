import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {model,v,wire,sites,port,pins,type Net} from './model'
export function setup(el:HTMLElement,select:(i:number)=>void){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,150)
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 el.append(renderer.domElement)
 const controls=new OrbitControls(cam,renderer.domElement)
 controls.enableDamping=true;controls.minZoom=.45;controls.maxZoom=10
 const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
 scene.environment=pm.fromScene(room).texture;pm.dispose();room.dispose()
 scene.environmentIntensity=.68
 const light=new T.DirectionalLight(0xfff5ee,1.34);light.position.set(4,9,6);scene.add(light)
 const rim=new T.DirectionalLight(0x96cfff,1.35);rim.position.set(-6,6,-6);scene.add(rim)
 const {groups,cables}=model(scene)
 let site=0,net:Net='A'
 const grid=new T.GridHelper(50,50,0x537699,0x537699);grid.position.y=-1.28;grid.material.transparent=true;grid.material.opacity=.07;scene.add(grid)
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d')!,grad=ctx.createRadialGradient(64,64,0,64,64,64)
 grad.addColorStop(0,'white');grad.addColorStop(.2,'#ffffff88');grad.addColorStop(1,'#ffffff00');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 const texture=new T.CanvasTexture(canvas)
 for(const [x,w] of [[0,13],[-8.46,5]]){
 const shadow=new T.Mesh(new T.PlaneGeometry(w,w*.73),new T.MeshBasicMaterial({map:texture,color:0,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.set(x,-1.27,0);scene.add(shadow)}
 const circuit=new T.Group();scene.add(circuit)
 const cyan=new T.MeshBasicMaterial({color:0x34fbff,depthTest:false,depthWrite:false,transparent:true})
 const halo=new T.MeshBasicMaterial({color:0x00eeff,depthTest:false,depthWrite:false,transparent:true,opacity:.21,blending:T.AdditiveBlending})
 const dash=new T.LineDashedMaterial({color:0x74faff,dashSize:.062,gapSize:.048,depthTest:false,transparent:true})
 const dots=Array.from({length:6},()=>{const m=new T.Sprite(new T.SpriteMaterial({map:texture,depthTest:false,blending:T.AdditiveBlending,color:0x70ffff}));m.scale.setScalar(.29);m.renderOrder=5;scene.add(m);return m})
 let route=new T.CurvePath<T.Vector3>(),f=0,focus=-1
 function explode(value:number){
 f=value
 groups[2].position.z=2*f
 groups[5].position.y=f*1.18;groups[6].position.y=f*2.25;groups[7].position.y=f*3.31
 cables.forEach((m,i)=>{m.geometry.dispose();m.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(wire(f,i)),48,.039,10,false)})
 for(const m of circuit.children)(m as T.Mesh).geometry.dispose()
 circuit.clear();route=new T.CurvePath()
 const gaps:number[]=[]
 function segment(path:T.Curve<T.Vector3>,gap=false){
 if(gap){
 const delta=path.getPoint(1).sub(path.getPoint(0));gaps.push(delta.x,delta.y,delta.z)
 if(!delta.length())return
 const line=new T.Line(new T.BufferGeometry().setFromPoints(path.getPoints(1)),dash);line.computeLineDistances();circuit.add(line)
 }else for(const a of [cyan,halo]){
 const m=new T.Mesh(new T.TubeGeometry(path,path instanceof T.LineCurve3?1:48,a===cyan?.018:.058,7,false),a);circuit.add(m)}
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
 }else run(v(px,3.31,pz),pin)
 const land=local(5,v(px,3.84,pz)),pad=local(5,v(x,4.04,z)),base=local(6,v(x,4.04,z)),tip=local(6,v(x,4.28,z)),ball=local(7,v(x,4.28,z))
 gap(pin,land);run(land,...points.map(([a,b])=>local(5,v(a,4.028,b))),pad)
 gap(pad,base);run(base,tip);gap(tip,ball);run(ball,local(7,v(x,4.38,z)))
 el.dataset.gaps=JSON.stringify(gaps);el.dataset.net=(site+1)+'-'+net
 if(focus>=0)frame(focus,false)
 }
 const targets=[v(-8.46,2,0),v(0,1.8,0),v(1.3,1.75,.5),v(2,2,1.6),v(0,3.84,0),v(0,4,0),v(0,4.18,0),v(0,4.4,0)]
 const widths=[10,12,7,6,4,8,3.8,3]
 let w=1,h=1
 function frame(i=-1,reset=true){
 if(reset){controls.enableDamping=false;controls.update();controls.enableDamping=true}
 focus=i;groups[1].visible=![2,3,4].includes(i)
 const dir=reset?v(i===2?1.2:.54,i===5?.97:.43,1):cam.position.clone().sub(controls.target)
 const {x,z}=sites[site]
 if(i>=6)targets[i].set(x,i===6?4.18:4.4,z)
 if(i===4){const [a,b]=sites[site].nets[net][0];targets[i].set(a,3.84,b)}
 const target=i<0?v(-2.2,2.98,0):targets[i].clone().add(groups[i].position)
 controls.target.copy(target);cam.position.copy(target).addScaledVector(dir.normalize(),32)
 if(reset)cam.zoom=i<0?1:Math.min(16,10*w/h)/widths[i]
 cam.updateProjectionMatrix();controls.update()}
 new ResizeObserver(()=>{
 w=el.clientWidth;h=el.clientHeight
 renderer.setSize(w,h)
 const size=Math.max(16.8,9.95*w/h)
 cam.left=-size/2;cam.right=size/2;cam.top=size*h/w/2;cam.bottom=-cam.top;frame(focus,false)
 }).observe(el)
 frame()
 const ray=new T.Raycaster();let down=[0,0]
 el.onpointerdown=e=>{down=[e.clientX,e.clientY]}
 el.onclick=e=>{
 if(e.target!==renderer.domElement)return; if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
 const rect=el.getBoundingClientRect()
 ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/w*2-1,1-(e.clientY-rect.top)/h*2),cam)
 const hit=ray.intersectObjects(groups)[0]
 if(hit)select(hit.object.userData.id)}
 const labels=Array.from(el.querySelectorAll<HTMLElement>('button'))
 let reverse=false,stopped=false
 explode(.82);renderer.setAnimationLoop(t=>{
 controls.update()
 dots.forEach((m,i)=>{m.visible=circuit.visible&&!stopped;m.position.copy(route.getPointAt(((reverse?-1:1)*t/3400%1+1+i/6)%1))})
 const used:number[]=[]
 labels.forEach(m=>{
 const i=Number(m.dataset.i),p=targets[i].clone().add(groups[i].position).project(cam)
 m.hidden=focus>=0||cam.zoom>1.35||(f<.43&&i===6)||(f<.25&&i===5)
 const y=(1-p.y)*h/2
 if(used.some(top=>Math.abs(y-top)<28))m.hidden=true
 if(!m.hidden)used.push(y)
 m.style.left=(p.x+1)*w/2+'px';m.style.top=(1-p.y)*h/2+'px'})
 renderer.render(scene,cam)})
 return {frame,explode,channel(i:number,key:Net){site=i;net=key;const s=sites[i];targets[7].set(s.x,4.4,s.z);targets[6].set(s.x,4.18,s.z);targets[4].set(s.nets[key][0][0],3.84,s.nets[key][0][1]);explode(f)},trace(on:boolean,phase:string){
   circuit.visible=on;reverse=phase==='sense';stopped=phase==='open'||phase==='short'
   const color=stopped?0xff6550:reverse?0xffbd59:0x34fbff
   cyan.color.setHex(color);halo.color.setHex(color);dash.color.setHex(color)
   dots.forEach(dot=>dot.material.color.setHex(color))
 }}
}







