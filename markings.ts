import * as T from 'three'
import fixtures from './fixtures.json'
type Kit=keyof typeof fixtures

// Print in part-local coordinates so the overlay travels with each fixture.
function print(parent:T.Object3D,id:number,at:number[],size:number[],face:'top'|'front'|'right',
               draw:(ctx:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas')
 const [w,h]=size
 const scale=id===7?384:id===5||id===2?320:185
 canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale)
 const ctx=canvas.getContext('2d')!
 ctx.scale(scale,scale);ctx.translate(w/2,h/2)
 ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.lineWidth=.008
 ctx.fillStyle=ctx.strokeStyle='#d8ede1'
 draw(ctx)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const ink=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({
   map,transparent:true,depthWrite:false,roughness:.64,polygonOffset:true,polygonOffsetFactor:-1
 }))
 ink.position.set(at[0],at[1],at[2])
 if(face==='top')ink.rotation.x=-Math.PI/2
 if(face==='right')ink.rotation.y=Math.PI/2
 ink.userData.id=id;ink.receiveShadow=true
 ink.raycast=()=>{}
 parent.add(ink)
}
function type(c:CanvasRenderingContext2D,txt:string,x:number,y:number,h:number){
 c.save();c.translate(x,y);c.scale(h/64,h/64)
 c.font='bold 64px monospace';c.fillText(txt,0,0);c.restore()
}
function badge(c:CanvasRenderingContext2D,label:string,serial:string){
 c.fillStyle='#202733';c.fillRect(-.528,-.182,1.056,.364)
 c.fillStyle='#f2f3ef';c.fillRect(-.51,-.164,1.02,.328)
 c.fillStyle='#182538';type(c,label,0,-.091,.084)
 for(let j=0;j<52;j++)c.fillRect(-.447+j*.017,.002,.004+((j*j+3*j)%7)*.0016,.073)
 type(c,serial,0,.118,.055)
}
function via(c:CanvasRenderingContext2D,x:number,y:number,r=.017){
 c.save()
 for(const [radius,color] of [[r,'#d0ab58'],[r*.54,'#071a1b']] as const){
   c.fillStyle=color;c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fill()
 }
 c.restore()
}
export function markings(parent:T.Object3D,id:number,kit:Kit){
 if(id===0){
   print(parent,id,[-8.315,2,1.46],[1.9,5.8],'front',c=>{
     c.save();c.translate(.5,-2.32);c.scale(.68,.68);badge(c,'SYSTEM RACK','ATE  /  04');c.restore()
     c.fillStyle='#273240'
     for(let i=0;i<2;i++)type(c,'LOCK',-.77+i*.97,-.46,.053)
   })
 }
 if(id===1){
   print(parent,id,[4.049,2.4,.1],[1.2,.47],'right',c=>badge(c,'TEST HEAD','TH  /  04'))
   print(parent,id,[-2.046,1.76,2.601],[3.16,2.69],'front',c=>{
     c.fillStyle='#152332'
     for(let j=0;j<7;j++){
       const x=(j-3)*.448
       type(c,'0'+(j+1),x,-1.081,.102)
       type(c,'SLOT',x,.583,.056)
     }
   })
 }
 if(id===2||id===8){
   print(parent,id,[id===2?1.364:.111,1.75,.1],[5.08,2.47],'right',c=>{
     c.globalAlpha=.66
     if(id===2){
       for(let i=0;i<10;i++)for(let j=0;j<6;j++){
         const x=-2.21+i*.49,y=.97-j*.39
         if((j===2||j===3)&&i>0&&i<4||i>=4&&i<=5&&j>0&&j<5)continue
         c.save()
         c.strokeStyle='#73bd89';c.lineWidth=.009
         for(const side of [-1,1])for(let k=0;k<6;k++){
           const u=x+.116-k*.045,v=y+side*.17
           c.beginPath();c.moveTo(u,y+side*.117);c.lineTo(u,v-.018*side)
           c.lineTo(u+.018,v);c.stroke()
           if((k+j)%2===0)via(c,u+.018,v,.012)
         }
         c.restore()
         c.strokeRect(x-.173,y-.15,.346,.3)
         c.fillRect(x-.17,y-.144,.024,.024)
         type(c,'U'+(100+i*6+j),x+.101,y-.178,.043)
       }
       for(let j=0;j<12;j++){
         const y=.69-j*.116
         type(c,'CH'+(j+1),-.117,y,.055)
         via(c,-.39,y)
       }
       type(c,'PE  /  12 CH',.005,-.654,.06)
     }else for(let j=0;j<4;j++){
       c.strokeRect(-2.42,.47-j*.54,4.84,.51)
       type(c,'DPS '+(j+1),-.89,.582-j*.54,.07)
     }
   })
 }
 if(id===5){
   const {sites,hx,hz}=fixtures[kit]
   print(parent,id,[0,4.023,0],[6,5.18],'top',c=>{
     c.globalAlpha=.82
     c.strokeRect(-2.84,-2.55,5.68,5.1)
     type(c,'LB-'+kit+'    REV.02',0,0,.083)
     sites.forEach(({x,z,s,nets},i)=>{
       c.save()
       c.lineJoin='round';c.lineCap='round'
       for(const [name,path] of Object.entries(nets)){
         c.beginPath()
         for(const [u,v] of path)c.lineTo(u,v)
         c.lineWidth=name==='VCC'||name==='GND'?.106:.074
         c.strokeStyle='#092b20';c.stroke()
         c.lineWidth-=.018;c.strokeStyle='#55a26d';c.stroke()
         const [u,v]=path[0]
         type(c,name,u,v+s*.116,.061)
       }
       for(let j=0;j<14;j++)via(c,x+(j-6.5)*.145,s*.196,.021)
       for(let j=0;j<11;j++)via(c,Math.sign(x)*2.704,s*(.48+j*.152),.019)
       c.restore()
       c.save();c.translate(x,z)
       c.strokeRect(-hx-.025,-hz-.025,2*hx+.05,2*hz+.05)
       type(c,'S'+(i+1),s*.39,-s*.822,.146)
       if(s<0)c.rotate(Math.PI)
       c.beginPath();c.moveTo(-hx,-hz-.055);c.lineTo(-hx+.094,-hz-.055);c.lineTo(-hx,-hz-.147);c.fill()
       for(const [j,a] of [-1.07,-.67,.19].entries()){
         c.strokeRect(a-.077,.795,.154,.247)
         type(c,'R'+(i+1)+(j+1),a+.147,.93,.053)
       }
       for(let j=0;j<2;j++){
         c.strokeRect(.65+j*.214,-.4,.16,.36)
         type(c,'C'+(i+1)+(j+1),.73+j*.214,-.485,.055)
       }
       c.restore()
     })
   })
 }
 if(id===7){
   const height={YZP:4.556,DBV:4.527,DSF:4.415,DCK:4.482,DRL:4.482}[kit]
   for(const {x,z} of fixtures[kit].sites){
     print(parent,id,[x,height+.005,z],[.32,.34],'top',c=>{
       c.fillStyle='#aeb4bb';type(c,'1G'+({YZP:'08',DBV:'32',DSF:'00',DCK:'86',DRL:'02'}[kit]),0,.112,.069)
     })
   }
 }
}

