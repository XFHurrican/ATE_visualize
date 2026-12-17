import {pattern,type Device} from './simulation'

export const demo = `dps.configure(3.3, 12)  # V, mA
dps.on(1)               # ms
wait_us(100)
measure()
pattern.run(10, 15)     # MHz, pF
measure()
dps.off()`
export const limited=demo.replace('dps.on','dps.limit(2, 1)         # S2, mA\ndps.on')
export interface Reading {
  v:number
  supply:number
  icc:number
  limit:number
  state:string
  bit:string
  fail:boolean
}
export interface Frame {
  t:number
  label:string
  line:number
  command:string
  set:number
  rows:Reading[]
  vector:boolean
}
export function compile(source:string,chip:Device){
 const frames:Frame[]=[]
 let set=0, target=3.3, t=0, on=false, configured=false, previous=0
 const rails=Array.from({length:4},(_,i)=>({
   v:0,supply:0,icc:0,limit:12,state:'OFF',bit:'—',fail:false,
   r:.32+i*.065,c:1.1*(1+i*.012),armed:false
 }))
 function store(label:string,line:number,command:string,vector=false){
   frames.push({t,label,line,command,set,rows:rails.map(r=>({...r})),vector})
 }
 store('待机',0,'')
 const lines=source.split('\n')
 if(lines.length>80)throw Error('最多 80 行')
 lines.forEach((raw,index)=>{
   const command=raw.split('#')[0].trim(),line=index+1
   if(!command)return
   function error(msg:string):never{throw Error('第 '+line+' 行 · '+msg)}
   const match=/^([a-z_.]+)\s*\(([^()]*)\)$/.exec(command)
   if(!match)return error('请使用 函数名(参数) 格式')
   const fields=match[2].trim()?match[2].split(',').map(s=>s.trim()):[]
   const [a,b]=fields.map(Number)
   function check(...ranges:number[][]){
     if(fields.length!==ranges.length)error('需要 '+ranges.length+' 个参数')
     fields.forEach((s,i)=>{
       const [lo,hi]=ranges[i]
       if(!/^(?:\d+\.?\d*|\.\d+)$/.test(s)||+s<lo||+s>hi)
         error('参数 '+(i+1)+' 范围 '+lo+'–'+hi)
     })
   }
   // us, uF, ohm, mA. Exact RC response to a constant source and
   // piecewise constant DUT load, including the current-limited interval.
   function advance(dt:number,label:string,load=.003,vector=false,bit='—'){
     t+=dt
     rails.forEach((r,i)=>{
       const icc=(r.armed||!vector?load:.003)*(1+.01*i)
       const equilibrium=set-r.r*icc/1000
       const knee=set-r.r*r.limit/1000
       let rest=dt
       if(r.v<knee){
         const slope=(r.limit-icc)/(1000*r.c)
         const duration=slope>0?Math.min(dt,(knee-r.v)/slope):dt
         r.v+=duration*slope
         rest-=duration
       }
       if(rest>0)r.v=equilibrium+(r.v-equilibrium)*Math.exp(-rest/(r.c*r.r))
       r.v=Math.max(0,r.v)
       r.supply=Math.min(r.limit,Math.max(0,(set-r.v)*1000/r.r))
       r.icc=icc
       r.state=r.supply>=r.limit-1e-7?'CC':'CV'
       r.bit='—'
       if(vector){
         if(!r.armed||r.v<target*.95){r.armed=false;r.fail=true;r.state='欠压';r.bit='跳过'}
         else r.bit=bit
       }
     })
     store(label,line,command,vector)
   }
   switch(match[1]){
     case 'dps.configure':
       check([3,3.6],[.1,100])
       if(on)error('请先下电再配置')
       target=a;configured=true
       rails.forEach(r=>r.limit=b)
       store('配置',line,command);break
     case 'dps.limit':
       check([1,4],[.1,100])
       if(!Number.isInteger(a)||on||!configured)error('配置后、上电前指定整数站号 1–4')
       rails[a-1].limit=b;store('限流 S'+a,line,command);break
     case 'dps.on':{
       check([.01,50])
       if(!configured||on)error('需要先配置并处于下电状态')
       on=true
       rails.forEach(r=>r.fail=false)
       // Track a linear ramp in 16 display intervals. C*dV/dt in mA.
       for(let j=1;j<=16;j++){
         set=target*j/16;t+=a*1000/16
         rails.forEach((r,i)=>{
           const dt=a*1000/16, idle=.003*(1+i*.01)
           const demand=(set-r.v+idle*dt/(1000*r.c))/(r.r/1000+dt/(1000*r.c))
           r.supply=Math.min(r.limit,demand)
           r.v=Math.max(0,r.v+(r.supply-idle)*dt/(1000*r.c))
           r.icc=idle;r.state=demand>r.limit?'CC':'CV'
         })
         store('上电 '+Math.round(j*100/16)+'%',line,command)
       }
       break
     }
     case 'wait_us':
       check([.01,100000])
       if(!on)error('请先上电')
       for(let i=0;i<4;i++)advance(a/4,'稳定')
       break
     case 'pattern.run':{
       check([1,20],[1,100])
       if(!on)error('Pattern 前请先上电')
       rails.forEach(r=>r.armed=r.v>=target*.95)
       const vectors=pattern({chip,mode:'Pattern',rate:a,load:b,fault:'正常'},previous)
       vectors.forEach((row,j)=>{
         const current=row.current
         advance(1/a,'向量 '+(j+1),.003+(current-.003)*target/3.3,true,row.ab+'→'+row.y)
         previous=row.y
       })
       break
     }
     case 'measure':
       check();store('读数',line,command);break
     case 'dps.off':
       check();on=false;set=0;previous=0
       rails.forEach(r=>Object.assign(r,{v:0,supply:0,icc:0,armed:false,state:'OFF',bit:'—'}))
       store('下电',line,command);break
     default:error('未知指令 '+match[1])
   }
 })
 if(frames.length===1)throw Error('请编写调试指令')
 return frames
}
