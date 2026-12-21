import {interpret,type Value} from './phoenix-python'
import {devices,type Config} from './simulation'
import type {Net} from './model'
import type {Outcome,Reading} from './test-items'
import type {Parametric} from './parametric-programs'

const sites=[1,2,3,4]
type Kind='leakage'|'output'|'static'|'dynamic'|'delay'|'score'
type Sample={kind:Kind,net:Net,values:number[],issues:string[]}
const targets:Record<Parametric,Kind>={
 IIH:'leakage',IIL:'leakage',VOH:'output',VOL:'output',
 ICC:'static',DICC:'dynamic',TPD:'delay',AI:'score'
}
const units={
 A:['A',1],uA:['µA',1e6],mA:['mA',1e3],V:['V',1],s:['s',1],ns:['ns',1e9],score:['分',1]
} as const
type Unit=keyof typeof units
const displayUnit:Record<Kind,Unit>={leakage:'uA',output:'V',static:'uA',dynamic:'mA',delay:'ns',score:'score'}
const fmt=(v:number)=>String(+v.toPrecision(7))
function check(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg)}
function finite(x:Value|undefined):x is number{return typeof x==='number'&&Number.isFinite(x)}
function positive(x:Value){return finite(x)&&x>0}
function label(x:Value|undefined){
 check(typeof x==='string'&&x.length>0&&x.length<=100,'需要非空名称，限 100 字符')
 return x
}

// One interpreted program broadcasts settings to four sites. Only measurement
// snapshots, indexed by site and pin, can be passed to limits and analysis.
export function runParametric(item:Parametric,code:string,config:Config):Outcome{
 const rows=sites.map(()=>[] as Reading[])
 const logs=sites.map(()=>[] as string[])
 const samples=new Map<Value,Sample>()
 const {cpd,logic}=devices[config.chip]
 const connected=new Set<string>(),pmu=new Set<string>()
 const drive=new Map<string,string>()
 let supply=0,supplyCap=0,rate=0,load=0,calls=0
 let vectors:string[]=[]
 const busy=()=>vectors.length>0
 function requirePower(){
  check(connected.has('VCC')&&supply>0,'请先接通 VCC 并设置正电压')
 }
 function requirePins(names:string[]){
  for(const p of names)check(connected.has(p),'引脚未接通 '+p)
 }
 function output(){
  requirePins(['A','B','Y'])
  check(!busy(),'静态测量前请先停止向量')
  for(const p of ['A','B'])check(['high','low'].includes(drive.get(p)??''),'请先驱动输入 '+p)
  return logic(Number(drive.get('A')==='high'),Number(drive.get('B')==='high'))
 }
 function staticA(i:number){
  return (3+[0,0.05,0.12,0.24][i]+0.01*(cpd-23))*1e-6*supply/3.3
 }
 function dynamicA(){
  // The last-to-first transition belongs to the repeated pattern too.
  let totalPf=0
  const bits=vectors.map(ab=>logic(+ab[0],+ab[1]))
  bits.forEach((bit,i)=>{
   if(bit!==bits[(i+bits.length-1)%bits.length])totalPf+=cpd/2+(bit?load:0)
  })
  return totalPf/bits.length*supply*rate*1e-6
 }
 function snapshot(x:Value,kind?:Kind){
  const data=samples.get(x)
  check(data&&(!kind||data.kind===kind),'需要本轮'+(kind??'')+'测量结果')
  return data
 }
 try{
  interpret(code,(name,args,kw,line,site)=>{
   check(++calls<=300,'最多执行 300 次调用')
   const [pin,arg]=args
   const log=(msg:string)=>logs.forEach(l=>l.push('L'+line+'  '+msg))
   function params(n:number,...keys:string[]){
    check(args.length===n,name+' 需要 '+n+' 个位置参数')
    for(const key of keys)check(kw.has(key),'缺少参数 '+key)
    for(const key of kw.keys())check(keys.includes(key),'未知参数 '+key)
    if(kw.has('samples'))check(Number.isInteger(num('samples',1,4096)),'samples 需要整数')
    if(kw.has('wait_ms'))num('wait_ms',0,10000)
   }
   function num(k:string,min:number,max:number){
    const x=kw.get(k)
    check(finite(x)&&x>=min&&x<=max,k+' 范围 '+min+'～'+max)
    return x
   }
   function range(){
    const r=num('range_a',0,1.2)
    check(r>0,'电流量程必须为正')
    return r
   }
   function clamp(k:string,max:number){
    const v=kw.get(k)
    check(Array.isArray(v)&&v.length===2&&v.every(finite),'需要两个钳位值 '+k)
    const [lo,hi]=v as number[]
    check(lo>=-max&&lo<=0&&hi>0&&hi<=max,k+' 需满足 -'+max+' ≤ 下限 ≤ 0 < 上限 ≤ '+max)
    return [lo,hi]
   }
   function pins(){
    const names=label(pin).split(',').map(s=>s.trim())
    check(names.every(p=>['A','B','Y'].includes(p)),'信号引脚仅支持 A、B、Y')
    return names
   }
   function capture(kind:Kind,net:Net,values:number[],issues=sites.map(()=>'')){
    const map=new Map<number|string,Value>()
    const [unit,mul]=units[displayUnit[kind]]
    values.forEach((x,i)=>{
     check(Number.isFinite(x),'测量值溢出')
     map.set(i+1,new Map<string,Value>([[net,x]]))
     logs[i].push('L'+line+'  '+name+' '+net+' → '+fmt(x*mul)+' '+unit+(issues[i]?' · '+issues[i]:''))
    })
    samples.set(map,{kind,net,values,issues})
    return map
   }
   function powerIssue(i:number){
    return staticA(i)+(busy()?dynamicA()*(1+i*0.01):0)>supplyCap?'VCC 限流':''
   }
   switch(name){
    case 'ate.sites.active':params(0);return sites
    case 'print':{
     check(!kw.size&&args.every(x=>finite(x)||typeof x==='string'||typeof x==='boolean'),'print 请按站号和引脚取值')
     const text=args.join(' ').slice(0,400)
     logs.forEach((l,i)=>{if(site===undefined||site===i+1)l.push('L'+line+'  '+text)})
     return null
    }
    case 'ate.wait_ms':
     params(1)
     check(finite(pin)&&pin>=0&&pin<=10000,'等待时间为 0～10000 ms')
     log('等待 '+pin+' ms')
     break
    case 'ate.relay.power':case 'ate.relay.pin':{
     params(1,'on','wait_ms')
     const on=kw.get('on')
     check(typeof on==='boolean','on 需要 True 或 False')
     const power=name==='ate.relay.power'
     if(power)check(pin==='VCC','电源引脚为 VCC')
     const names=power?['VCC']:pins()
     if(!on){
      check(!busy()&&!names.some(p=>pmu.has(p)),'断开前请停止向量并释放 PPMU')
      if(power)check(supply===0,'断开前请先将 VCC 归零')
     }
     for(const p of names){
      if(on)connected.add(p)
      else{connected.delete(p);drive.delete(p)}
     }
     log(names.join(',')+(on?' 接通':' 断开'))
     break
    }
    case 'ate.dps.force_v':{
     params(1,'force_v','range_a','clamp_a','wait_ms')
     check(pin==='VCC'&&connected.has(pin),'请先接通 VCC')
     const [lo,hi]=clamp('clamp_a',1.2)
     check(Math.max(-lo,hi)<=range(),'VCC 钳位超过电流量程')
     supply=num('force_v',0,5)
     supplyCap=hi
     log('VCC = '+supply+' V')
     break
    }
    case 'ate.digital.drive':{
     params(1,'state')
     const state=label(kw.get('state'))
     const names=pins()
     check(!busy()&&['high','low','hiz'].includes(state),'先停止向量，state 取 high、low 或 hiz')
     if(state!=='hiz'){
      requirePower()
      requirePins(names)
      check(!names.includes('Y')&&!names.some(p=>pmu.has(p)),'不能驱动输出 Y 或 PPMU 占用的脚')
     }
     names.forEach(p=>drive.set(p,state))
     log(names.join(',')+' → '+state)
     break
    }
    case 'ate.ppmu.release':{
     params(1)
     const names=pins()
     names.forEach(p=>pmu.delete(p))
     log('释放 PPMU '+names.join(','))
     break
    }
    case 'ate.ppmu.fvmi':case 'ate.ppmu.fimv':{
     const fv=name==='ate.ppmu.fvmi'
     params(1,fv?'force_v':'force_a',fv?'clamp_a':'clamp_v','range_a','samples','wait_ms')
     requirePower()
     check(pin==='A'||pin==='B'||pin==='Y','需要单个引脚')
     requirePins([pin])
     check(!busy()&&!pmu.has(pin)&&drive.get(pin)==='hiz','测量脚需先设高阻，释放 PPMU 并停止向量')
     const r=range()
     const issues:string[]=sites.map((_,i)=>powerIssue(i))
     if(fv){
      check(pin==='A'||pin==='B','FVMI 用于输入 A 或 B')
      const other=pin==='A'?'B':'A'
      check(drive.get(other)==='low'||drive.get(other)==='high','请固定另一输入 '+other)
      const v=num('force_v',0,supply)
      const [lo,hi]=clamp('clamp_a',1.2)
      check(Math.max(-lo,hi)<=r,'PPMU 钳位超过量程')
      log(pin+' 强制 '+fmt(v)+' V')
      pmu.add(pin)
      const values=sites.map((_,i)=>{
       const low=-0.09-cpd*0.001-0.012*i
       const high=0.08+cpd*0.002+0.015*i
       const x=(low+(high-low)*v/supply)*(pin==='B'?1.05:1)*1e-6*supply/3.3
       if(x<lo||x>hi)issues[i]='PPMU 限流'
       return Math.max(lo,Math.min(hi,x))
      })
      return capture('leakage',pin,values,issues)
     }
     check(pin==='Y','负载测量请使用 Y')
     const bit=output(),amps=num('force_a',-r,r)
     const [lo,hi]=clamp('clamp_v',10)
     pmu.add(pin)
     log('Y = '+bit+'，强制 '+fmt(amps*1000)+' mA')
     const values=sites.map((_,i)=>{
      const v=bit*supply+amps*((bit?30:24)+0.2*cpd+i)
      if(v<lo||v>hi)issues[i]='PPMU 限压'
      if(bit&&-amps+staticA(i)>supplyCap)issues[i]='VCC 限流'
      return Math.max(lo,Math.min(hi,v))
     })
     return capture('output','Y',values,issues)
    }
    case 'ate.digital.timing':
     params(0,'rate_mhz','load_pf')
     check(!busy(),'修改时序前先停止向量')
     rate=num('rate_mhz',0.01,100)
     load=num('load_pf',0,200)
     log(rate+' MHz · '+load+' pF')
     break
    case 'ate.digital.start':{
     params(1)
     requirePower()
     requirePins(['A','B','Y'])
     check(rate>0,'先配置 digital.timing')
     check(!busy()&&!pmu.size&&['A','B','Y'].every(p=>(drive.get(p)??'hiz')==='hiz'),'启动前请停止旧向量、释放 PPMU 并将引脚置高阻')
     check(Array.isArray(pin)&&pin.length>=2&&pin.length<=32&&pin.every(x=>typeof x==='string'&&/^[01]{2}$/.test(x)),'需要 2～32 个二进制 AB 向量')
     vectors=pin as string[]
     log('循环 AB '+vectors.join(' ')+' → Y '+vectors.map(v=>logic(+v[0],+v[1])).join(''))
     break
    }
    case 'ate.digital.stop':
     params(0)
     if(busy())log('停止向量')
     vectors=[]
     break
    case 'ate.dps.measure_i':{
     params(1,'range_a','samples','wait_ms')
     check(pin==='VCC','需要测量 VCC')
     requirePower()
     check(!pmu.size,'测电源电流前请释放 PPMU')
     if(item==='DICC')check(busy(),'动态电流需要先启动向量')
     if(!busy())output()
     const r=range(),extra=busy()?dynamicA():0
     const values=sites.map((_,i)=>staticA(i)+extra*(1+i*0.01))
     return capture(busy()?'dynamic':'static','VCC',values.map(x=>Math.min(x,supplyCap)),
      values.map((x,i)=>powerIssue(i)||(x>r?'电流超量程':'')))
    }
    case 'ate.counter.delay':{
     params(2,'start_edge','stop_edge','threshold_v','samples','wait_ms')
     requirePower()
     check(pin==='A'&&arg==='Y'&&busy(),'测延迟需要运行 A → Y 翻转向量')
     const from=kw.get('start_edge'),to=kw.get('stop_edge')
     check((from==='rise'||from==='fall')&&(to==='rise'||to==='fall'),'边沿仅支持 rise 或 fall')
     const v=num('threshold_v',0,supply)
     check(v>0&&v<supply,'阈值应位于 0 与 VCC 之间')
     const edge=(x:number,y:number)=>x===y?'none':x<y?'rise':'fall'
     const match=vectors.some((a,j)=>{
      const b=vectors[(j+1)%vectors.length]
      return a[1]===b[1]&&edge(+a[0],+b[0])===from&&edge(logic(+a[0],+a[1]),logic(+b[0],+b[1]))===to
     })
     check(match,'向量中无指定的 A → Y 边沿，请检查真值表和触发方向')
     const offset=(v/supply-0.5)*(to==='rise'?1:-1)
     const delays=sites.map((_,i)=>(1.2+0.055*(cpd+load)+0.03*i+(to==='fall'?0.12:0)+offset)*3.3/supply)
     check(delays.every(d=>d<1000/rate),'传播延迟超出向量周期')
     log('A '+from+' → Y '+to+' @ '+v+' V')
     return capture('delay','Y',delays.map(t=>t*1e-9),sites.map((_,i)=>powerIssue(i)))
    }
    case 'ate.analysis.nearest_neighbor':{
     params(3,'scales')
     const features=[snapshot(pin,'static'),snapshot(arg,'output'),snapshot(args[2],'delay')]
     check(features.every(f=>!f.issues.some(Boolean)),'特征测量超量程或被钳位，请先检查激励')
     const scales=kw.get('scales')
     check(Array.isArray(scales)&&scales.length===3&&scales.every(positive),'需要三个正的缩放量 (A, V, s)')
     const scores=sites.map((_,i)=>Math.min(...sites.filter(id=>id!==i+1).map(id=>
      Math.hypot(...features.map((f,k)=>(f.values[i]-f.values[id-1])/Number(scales[k]))))))
     return capture('score','Y',scores)
    }
    case 'ate.limits.apply':{
     params(2,'unit','low','high')
     const title=label(pin),data=snapshot(arg)
     check(data.kind===targets[item],item+' 判定需要 '+targets[item]+' 测量结果')
     const unit=label(kw.get('unit'))
     check(Object.hasOwn(units,unit),'未知判定单位 '+unit)
     const [symbol,factor]=units[unit as Unit]
     const type=displayUnit[data.kind]
     check(unit===type||(['uA','mA'].includes(type)&&['A','uA','mA'].includes(unit))||(type==='ns'&&unit==='s'),'单位不匹配，建议 '+type)
     const lo=kw.get('low'),hi=kw.get('high')
     check(finite(lo)&&finite(hi)&&lo<=hi,'需要数值 low ≤ high')
     check(rows[0].length<24,'最多判定 24 次')
     const verdict=new Map<number|string,Value>()
     data.values.forEach((raw,i)=>{
      const x=Number((raw*factor).toPrecision(14))
      const issue=data.issues[i]
      const pass=!issue&&x>=lo&&x<=hi
      const value=fmt(x)+' '+symbol
      const detail=title+' · '+data.net+'  '+value+'  ['+lo+', '+hi+']  '+(pass?'PASS':'FAIL')+(issue?' · '+issue:'')
      rows[i].push({pass,value,net:data.net,detail})
      logs[i].push('L'+line+'  '+detail)
      verdict.set(i+1,pass)
     })
     return verdict
    }
    default:throw Error('未知四站接口 '+name)
   }
   return null
  })
  check(rows[0].length,'缺少 ate.limits.apply 判定')
  return {rows,logs,error:''}
 }catch(e){return {rows:sites.map(()=>[]),logs,error:(e as Error).message}}
}


