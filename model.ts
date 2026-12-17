/// <reference types="vite/client" />
import * as T from 'three'
import {markings} from './markings'
import {finishPart} from './studio'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import asset from './ate.glb?inline'
import sites from './sites.json'
import fixtures from './fixtures.json'
import dbv from './DBV.glb?inline'
import dck from './DCK.glb?inline'
import drl from './DRL.glb?inline'
import dsf from './DSF.glb?inline'
export {sites,fixtures}
export type Kit=keyof typeof fixtures
export const names=['支撑柜','测试头','PE 仪器卡','同轴线束','Pogo Block','负载板','测试插座','DUT 芯片','DPS 电源板']
export const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
export const pins=['A','B','Y'] as const
export type Net=keyof typeof sites[number]['nets']
export const port=(i:number)=>v(1.59,1.06+i*.116,.36)
export function wire(f:number,i:number){
 const site=sites[Math.floor(i/3)], [x,z]=site.nets[pins[i%3]][0]
 const a=port(i), lane=2.62+i*.055
 return [v(a.x,a.y,.36+2*f),v(2.03,a.y,.36+2*f),v(lane,a.y+.08,site.s*.86+f*.68),
   v(lane,2.86,site.s*1.86),v(lane-.27,3.02,z),v(x+.13,3.04,z),v(x,3.308,z)]
}
export function powerWire(f:number,i:number){
 const site=sites[Math.floor(i/2)],ret=i%2
 const [x,z]=site.nets[ret?'GND':'VCC'][0]
 const y=.94+Math.floor(i/2)*.54+ret*.15
 const lane=.48+i*.082
 return new T.CatmullRomCurve3([
   v(.357,y,1.1+f*2.36),v(lane,y,1.1+f*2.36),
   v(lane,y+.24,site.s*.9+f*1.8),v(lane,2.85,site.s*1.8),
   v(lane,3.117,z-site.s*(.13+i*.072)),v(x,3.13,z-site.s*.14),v(x,3.308,z)
 ])
}
export function model(scene:T.Scene,shadows:()=>void){
 const groups=names.map((name,i)=>{const g=new T.Group();g.name=name;g.userData.id=i;scene.add(g);return g})
 const loader=new GLTFLoader()
 const variants=new Map<Kit,T.Object3D[]>()
 let active:Kit='YZP'
 function mount(kit:Kit){
   active=kit
   const parts=variants.get(kit)
   if(!parts)return
   parts.forEach((node,j)=>groups[j+5].clear().add(node))
   shadows();document.body.dataset.kit=kit
 }
 const assets={YZP:asset,DBV:dbv,DCK:dck,DRL:drl,DSF:dsf}
 Promise.all((Object.keys(assets) as Kit[]).map(async kit=>{
   const {scene:source}=await loader.loadAsync(assets[kit])
   function part(name:string,i:number){
     const node=source.getObjectByName(name)!
     node.traverse(o=>{o.userData.id=i;if(o instanceof T.Mesh)finishPart(o)})
     markings(node,i,kit)
     return node
   }
   if(kit==='YZP'){
     ;['Tower','Head','PE','','Pogo','','','','DPS'].forEach((name,i)=>{
       if(name)groups[i].add(part(name,i))
     })
   }
   variants.set(kit,['LoadBoard','Socket','DUT'].map((name,i)=>
     part(kit==='YZP'?name:name+'_'+kit,5+i)))
   if(active===kit)mount(kit)
 })).then(()=>{shadows();document.body.dataset.model='blender'})
   .catch(e=>{console.error(e);document.body.dataset.model='error'})
 const jacket=new T.MeshStandardMaterial({color:0x101820,roughness:.41})
 const cables=Array.from({length:12},(_,i)=>{
   const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(wire(0,i)),48,.039,10,false),jacket)
   m.castShadow=m.receiveShadow=true;m.userData.id=3;groups[3].add(m);return m
 })
 const power=Array.from({length:8},(_,i)=>{
   const mesh=new T.Mesh(new T.TubeGeometry(powerWire(0,i),60,.033,9,false),
     new T.MeshStandardMaterial({color:i%2?0x192539:0xc53324,roughness:.44}))
   mesh.castShadow=mesh.receiveShadow=true;mesh.userData.id=8;scene.add(mesh);return mesh
 })
 return {groups,cables,power,mount}
}
