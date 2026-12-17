import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'

const fixtures=JSON.parse(readFileSync('fixtures.json','utf8'))
const read=async path=>{
 const b=readFileSync(path)
 return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene
}
const base=await read('ate.glb')
function contact(node,[x,z],y,dir){
 const ray=new Raycaster(new Vector3(x,y-dir*.06,z),new Vector3(0,dir,0),0,.12)
 assert(ray.intersectObject(node,true).some(hit=>Math.abs(hit.point.y-y)<.0001),
   node.name+' missing contact at '+[x,y,z])
}
for(const [kit,layout] of Object.entries(fixtures)){
 const main=kit==='YZP'
 const model=main?base:await read(kit+'.glb')
 const part=name=>model.getObjectByName(main?name:name+'_'+kit)
 for(const [i,site] of layout.sites.entries()){
   for(const [net,points] of Object.entries(site.nets)){
     const pad=points.at(-1)
     assert.deepEqual(points[0],fixtures.YZP.sites[i].nets[net][0])
     contact(base.getObjectByName('Pogo'),points[0],3.84,-1)
     contact(part('LoadBoard'),points[0],3.84,1)
     contact(part('LoadBoard'),pad,4.04,-1)
     contact(part('Socket'),pad,4.04,1)
     contact(part('Socket'),pad,4.28,-1)
     contact(part('DUT'),pad,4.28,1)
   }
 }
 console.log(kit,'4 sites × 5 networks aligned')
}
