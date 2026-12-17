/// <reference types="vite/client" />
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import asset from './ate.glb?inline'
import sites from './sites.json'
export {sites}
export const names=['支撑柜','测试头','PE 仪器卡','同轴线束','Pogo Block','负载板','测试插座','BGA DUT']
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
export function model(scene:T.Scene){
 const groups=names.map((name,i)=>{const g=new T.Group();g.name=name;g.userData.id=i;scene.add(g);return g})
 new GLTFLoader().loadAsync(asset).then(({scene:source})=>{
   ;['Tower','Head','PE','','Pogo','LoadBoard','Socket','DUT'].forEach((name,i)=>{
     if(!name)return
     const node=source.getObjectByName(name)!
     node.traverse(o=>o.userData.id=i)
     groups[i].add(node)
   })
   document.body.dataset.model='blender'
 }).catch(e=>{console.error(e);document.body.dataset.model='error'})
 const jacket=new T.MeshStandardMaterial({color:0x101820,roughness:.41})
 const cables=Array.from({length:12},(_,i)=>{
   const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(wire(0,i)),48,.039,10,false),jacket)
   m.userData.id=3;groups[3].add(m);return m
 })
 return {groups,cables}
}
