import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export const names=['支撑柜','测试头','PE 仪器卡','同轴线束','Pogo Block','负载板','测试插座','BGA DUT']
export const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
export function model(scene:T.Scene){
 const groups=names.map((name,i)=>{const g=new T.Group(); g.name=name;g.userData.id=i;scene.add(g);return g})
 const [cab,h,p,c,b,l,s,d]=groups
 const silver=0xaeb3be,steel=0x667488,black=0x171d28,dark=0x343e50,blue=0x2354a0,gold=0xffb950,green=0x014531
 const mats=new Map<number,T.MeshStandardMaterial>()
 function mat(color:number){
 if(!mats.has(color)) mats.set(color,new T.MeshStandardMaterial({color,metalness:color===green||color===black?.18:.65,roughness:.39}))
 return mats.get(color)!}
 const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,20),new T.SphereGeometry(.5,12,8)]
 const batches=new Map<string,T.Matrix4[]>()
 function part(g:T.Group,k:number,a:number,x:number,y:number,z:number,w:number,t:number,r:number,axis=0){
 const key=[g.userData.id,k,a].join(',')
 if(!batches.has(key))batches.set(key,[])
 batches.get(key)!.push(new T.Matrix4().makeRotationFromEuler(new T.Euler(axis===1?Math.PI/2:0,0,axis===2?Math.PI/2:0)).scale(v(w,t,r)).setPosition(x,y,z))}
 function box(g:T.Group,a:number,x:number,y:number,z:number,w:number,t:number,r:number,round=0){
 if(!round)return part(g,0,a,x,y,z,w,t,r)
 const m=new T.Mesh(new RoundedBoxGeometry(w,t,r,2,round),mat(a));m.position.set(x,y,z);g.add(m)}
 function rod(g:T.Group,a:number,x:number,y:number,z:number,w:number,t:number,axis=0){part(g,1,a,x,y,z,w,t,w,axis)}
 function tube(g:T.Group,a:number,pts:T.Vector3[],radius:number){
 const path=new T.CatmullRomCurve3(pts)
 g.add(new T.Mesh(new T.TubeGeometry(path,60,radius,10,false),mat(a)));return path}
 // Manipulator
 box(cab,steel,-7,2,-1,2.3,6,2.6,.13)
 box(cab,silver,-7,2,-1,2.34,5.82,2.62,.09)
 box(cab,blue,-7.91,2,.33,.32,5.78,.08)
 for(let i=0;i<2;i++){
 box(cab,silver,-7.25+i*.91,2,.34,.897,5.69,.06)
 box(cab,black,-7.56+i*.91,2,.4,.093,.56,.1,.03)
 for(let j=0;j<12;j++)box(cab,dark,-7.25+i*.91,-.42+j*.032,.374,.65,.018,.02)
 for(let z of [-2,0])rod(cab,steel,-7.88+i*1.76,-1.13,z,.32,.26)
 }
 for(let i=0;i<26;i++)box(cab,black,-5.82,3.1+i*.047,-1,.04,.026,1.62)
 rod(cab,steel,-6.43,5.16,-1,.1,.4)
 ;[0x00b585,0xffaa22,0xf33737].forEach((a,i)=>rod(cab,a,-6.43,5.4+i*.16,-1,.22,.15))
 for(let [x,r,w] of [[-5.7,1.95,.5],[-5.38,1.56,.26],[-5.12,1.2,.3],[-4.52,.84,1.06]])rod(cab,x===-5.38?dark:steel,x,1.7,-.4,r,w,2)
 box(cab,silver,-4.65,1.7,-.4,1.41,.69,.93,.08)
 for(let j=0;j<5;j++)tube(cab,black,[v(-5.52,.94,-.3+j*.1),v(-5.25,.47,-.3+j*.1),v(-4,.63,-.3+j*.1)],.051)
 cab.position.x=-1.45
 box(cab,steel,-3.45,1.7,-.4,1.61,.62,.8,.05)
 for(let j=0;j<5;j++)tube(cab,black,[v(-4,.63,-.3+j*.1),v(-3.29,.84,-.3+j*.1),v(-2.55,1.43,-.3+j*.1)],.051)
 // Skin and card cage
 box(h,silver,0,.12,0,8,.33,6,.13)
 box(h,dark,0,1.78,-2.83,7.94,3.23,.3)
 for(let i of [-1,1]){
 box(h,silver,i*3.83,1.82,0,.36,3.43,5.98,.12)
 box(h,blue,i*3.84,1.82,2.45,.38,2.96,1,.08)
 box(h,black,i*4.05,1.79,1.55,.13,1,.19,.06)
 for(let z of [-2.6,-1,.9,2.7])for(let y of [.47,3.12])rod(h,steel,i*4.02,y,z,.104,.045,2)
 for(let j=0;j<24;j++)box(h,dark,i*4.012,1.05+j*.06,-1.9,.014,.029,1.4)
 }
 box(h,silver,0,3.44,0,8.03,.32,6.03,.11)
 box(h,steel,0,3.606,0,7.72,.03,5.78,.014)
 for(let i=-6;i<=6;i++)for(let z of [-2.78,2.78]){
 rod(h,silver,i*.57,3.63,z,.104,.035);rod(h,dark,i*.57,3.65,z,.049,.01)}
 for(let i=0;i<10;i++){
 const x=-3.39+i*.448
 box(h,green,x,1.75,-.15,.075,2.46,4.97)
 box(h,steel,x,1.77,2.4,.435,2.84,.32,.032)
 box(h,silver,x,1.77,2.571,.412,2.76,.05)
 box(h,black,x,1.8,2.7,.104,.99,.2,.04)
 for(let y of [.49,3.04])rod(h,steel,x,y,2.61,.087,.06,1)
 for(let y of [.69,2.58])for(let j=-2;j<=2;j++)box(h,black,x+j*.064,y,2.6,.037,.26,.016)
 }
 for(let j=0;j<14;j++)for(let y of [.31,3.25])box(h,steel,1.03+j*.19,y,0,.06,.07,5.45)
 // PE, component side faces +X
 box(p,green,1.31,1.75,.1,.1,2.48,5.1)
 box(p,silver,1.29,1.75,2.72,.34,2.78,.15,.034)
 for(let y of [.47,3.03]){
 box(p,silver,1.3,y,0,.24,.106,5.34)
 rod(p,dark,1.3,y,2.81,.11,.06,1)}
 for(let i=0;i<10;i++)for(let j=0;j<6;j++){
 let z=2.31-i*.49,y=.78+j*.39
 if(j===2&&i>0&&i<4)continue
 box(p,(i+j)%5===0?steel:black,1.4,y,z,.08,i%3===0?.26:.17,i%3===0?.32:.22)
 for(let k=0;k<5;k++)box(p,0x8a9453,1.367,y-.165+k*.012,z,.009,.005,.44)
 for(let k=0;k<3;k++)box(p,silver,1.38,y-.09+k*.08,z+.206,.036,.042,.033)
 for(let k=0;k<6;k++)box(p,gold,1.38,y+.14,z-.14+k*.052,.04,.06,.021)
 }
 for(let j=0;j<7;j++)box(p,0xada45a,1.367,1.38+j*.019,1.14,.012,.008,2.53)
 const start=v(1.46,1.56,2.31),end=v(1.55,1.56,.36)
 const pin=v(1.2,3.84,1.74)
 const wire=(f:number,j=0)=>[v(end.x,end.y+j*.115,end.z+f*2),v(2,end.y+j*.115,end.z+f*2),v(2.78,1.59+j*.115,1.4+f*.8),v(2.93,2.23+j*.115,1.74),v(2.76,2.85+j*.11,1.74),v(1.36+j*.12,3.04,1.74),v(1.2+j*.12,3.31,1.74)]
 for(let j=-2;j<=2;j++)rod(p,gold,1.5,1.56+j*.115,.36,.112,.23,2)
 const cables=Array.from({length:5},(_,i)=>{const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(wire(0,i-2)),48,.054,10,false),mat(black));c.add(m);return m})
 for(let x of [-2.16,-1.2,0,1.2,2.16])for(let z of [-1.74,1.74]){
 box(b,dark,x,3.69,z,.81,.14,.56,.04)
 for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++) {
 rod(b,gold,x+i*.12,3.8,z+j*.12,.053,.08)
 rod(l,gold,x+i*.12,3.85,z+j*.12,.089,.02)}
 for(let i of [-1,1])rod(b,silver,x+i*.35,3.77,z,.066,.03)
 }
 rod(b,gold,1.2,3.55,1.74,.09,.48)
 for(let i=0;i<8;i++)for(let j of [-1,1])box(l,0x91884a,j*(.41+i*.055),4.024,1.19,.009,.006,1.35)
 box(l,green,0,3.94,0,5.28,.16,4.16,.075)
 for(let i of [-1,1])for(let j of [-1,1]){
 rod(l,silver,2.45*i,4.05,1.91*j,.16,.08)
 for(let k=0;k<11;k++){
 box(l,0x899854,i*(.86+k*.087),4.024,j*.97,.014,.008,1.4)
 for(let n=0;n<4;n++)box(l,n%2?gold:black,i*(1.87+n*.154),4.05,j*(.21+k*.129),.111,.06,.066)
 }
 for(let k=0;k<3;k++)box(l,black,i*1.38,4.064,j*(.45+k*.45),.44,.088,.29)
 }
 for(let i of [-1,1]){
 box(s,black,i*.64,4.17,0,.16,.29,1.44,.026)
 box(s,black,0,4.17,i*.64,1.12,.29,.16,.024)
 for(let j of [-1,1])rod(s,steel,i*.63,4.32,j*.63,.088,.024)}
 box(s,dark,0,4.12,0,1.13,.13,1.13)
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
 rod(l,gold,i*.11,4.03,j*.11,.08,.02)
 rod(s,gold,i*.11,4.16,j*.11,.045,.24)
 part(d,2,silver,i*.11,4.326,j*.11,.092,.092,.092)}
 box(d,0x193d36,0,4.396,0,1.074,.048,1.074)
 box(d,black,0,4.49,0,1.04,.14,1.04,.047)
 rod(d,silver,-.4,4.564,.4,.063,.01)
 for(const [key,arr] of batches){
 const [id,k,a]=key.split(',').map(Number)
 const mesh=new T.InstancedMesh(shapes[k],mat(a),arr.length)
 arr.forEach((m,i)=>mesh.setMatrixAt(i,m));groups[id].add(mesh)}
 return {groups,cables,wire,start,end,pin}
}

