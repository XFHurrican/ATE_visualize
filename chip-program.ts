import {interpret,type Value} from './phoenix-python'
import {continuity,pattern,type Config} from './simulation'

export const templates={
 OS:`# VCC = 0 V，逐脚强制电流并测量电压
force_a = -100e-6
for pin in ("A", "B", "Y"):
    ate.relay.pin(pin, on=True, wait_ms=2)
    v = ate.ppmu.fimv(pin, force_a=force_a,
                      clamp_v=(-1.5, 1.5),
                      range_a=500e-6, samples=4, wait_ms=4)
    ate.limits.apply(pin, v, unit="V",
                     low=-0.90, high=-0.20)
    ate.relay.pin(pin, on=False, wait_ms=2)`,
 Pattern:`# AB 输入顺序，10 MHz，负载 15 pF
vectors = ("00", "01", "11", "10",
           "00", "11", "01", "11")
ate.digital.run(vectors, low_v=0.8, high_v=2.3)`
}
type Pin=ReturnType<typeof continuity>[number]&{low:number,high:number}
type Vector=ReturnType<typeof pattern>[number]
export type ChipRun={pins:Pin[],vectors:Vector[],log:string[]}
export function executeChip(code:string,config:Config,faults:string[]){
 const runs:ChipRun[]=faults.map(()=>({pins:[],vectors:[],log:[]}))
 const os=config.mode==='OS'
 const ids=runs.map((_,i)=>i+1)
 const relays=new Set<string>()
 let pending:{pin:string,values:Map<number|string,Value>,currents:number[]}|undefined
 let calls=0
 function check(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg)}
 try{
  interpret(code,(name,args,kw,line,site)=>{
   check(++calls<=200,'调用超过 200 次')
   function params(n:number,...keys:string[]){
    check(args.length===n,'需要 '+n+' 个位置参数')
    for(const key of keys)check(kw.has(key),'缺少参数 '+key)
    for(const key of kw.keys())check(keys.includes(key),'未知参数 '+key)
   }
   function num(key:string,min:number,max:number){
    const x=kw.get(key)
    check(typeof x==='number'&&x>=min&&x<=max,key+' 范围 '+min+'～'+max)
    return x
   }
   const [pin,reading]=args
   if(name==='ate.sites.active'){params(0);return ids}
   if(name==='print'){
    check(!kw.size&&args.every(x=>typeof x==='number'||typeof x==='string'||typeof x==='boolean'),'print 请先按站号和引脚索引')
    runs.forEach((r,i)=>{if(site===undefined||site===i+1)r.log.push('L'+line+' '+args.join(' ').slice(0,300))})
    return null
   }
   if(!os){
    check(name==='ate.digital.run','Pattern 模式请调用 ate.digital.run')
    params(1,'low_v','high_v')
    check(Array.isArray(pin)&&pin.length>0&&pin.every(x=>typeof x==='string'&&/^[01]{2}$/.test(x)),'输入需要 AB 二进制字符串元组')
    const low=num('low_v',0,3.3),high=num('high_v',0,3.3)
    check(low<high,'低电平上限必须小于高电平下限')
    const ab=pin as string[]
    const offset=runs[0].vectors.length
    check(offset+ab.length<=32,'每轮最多 32 个向量')
    const verdict=new Map<number|string,Value>()
    runs.forEach((r,i)=>{
     const rows=pattern({...config,fault:faults[i]},r.vectors.at(-1)?.y??0,ab,offset)
     const measured=rows.map(v=>{
      const voltage=v.voltage+.001*i
      const pass=v.expected?voltage>=high:voltage<=low
      return {...v,current:v.current*(1+i*.01),voltage,result:pass?'PASS':'FAIL'}
     })
     r.vectors.push(...measured)
     verdict.set(i+1,measured.every(v=>v.result==='PASS'))
    })
    return verdict
   }
   check(typeof pin==='string'&&['A','B','Y'].includes(pin),'OS 引脚仅支持 A、B、Y')
   if(name==='ate.relay.pin'){
    params(1,'on','wait_ms')
    num('wait_ms',0,10000)
    check(typeof kw.get('on')==='boolean','on 需要 True 或 False')
    if(kw.get('on'))relays.add(pin)
    else relays.delete(pin)
    return null
   }
   if(name==='ate.ppmu.fimv'){
    params(1,'force_a','clamp_v','range_a','samples','wait_ms')
    check(relays.has(pin),'请先接通 '+pin)
    check(!pending,'请先判定上一次测量')
    const amps=num('force_a',-0.001,0)
    const range=num('range_a',0,1.2)
    check(range>0&&Math.abs(amps)<=range,'强制电流超过量程')
    check(Number.isInteger(num('samples',1,4096)),'samples 必须为整数')
    num('wait_ms',0,10000)
    const clamp=kw.get('clamp_v')
    check(Array.isArray(clamp)&&clamp.length===2&&clamp.every(v=>typeof v==='number'&&Math.abs(v)<=10)&&Number(clamp[0])<0&&Number(clamp[1])>=0,'钳位需要 (负下限, 非负上限)，范围 ±10 V')
    const values=new Map<number|string,Value>(),currents:number[]=[]
    faults.forEach((fault,i)=>{
     const ref=continuity(fault).find(p=>p.pin===pin)!
     const resistance=ref.result==='开路'?Infinity:-(ref.voltage-(ref.result==='PASS'?.002*i:0))*10000
     const v=amps===0?0:Math.max(Number(clamp[0]),amps*resistance)
     values.set(i+1,new Map<string,Value>([[pin,v]]))
     currents.push(v/resistance*1000)
    })
    pending={pin,values,currents}
    return values
   }
   check(name==='ate.limits.apply','未知 OS 接口 '+name)
   params(2,'unit','low','high')
   check(pending&&pending.values===reading&&pending.pin===pin,'需要本站同一引脚的最新 FIMV 结果')
   check(kw.get('unit')==='V','OS 判定单位为 V')
   const low=num('low',-10,10),high=num('high',-10,10)
   check(low<=high,'下限不能大于上限')
   check(runs[0].pins.length<24,'每轮最多 24 个测试点')
   const {values,currents}=pending
   const verdict=new Map<number|string,Value>()
   runs.forEach((r,i)=>{
    const voltage=(values.get(i+1) as Map<string,number>).get(pin)!
    const result=voltage<low?'开路':voltage>high?'短路':'PASS'
    r.pins.push({pin,voltage,current:currents[i],result,low,high})
    verdict.set(i+1,result==='PASS')
   })
   pending=undefined
   return verdict
  })
  check(!pending,'还有 FIMV 读数未调用 ate.limits.apply 判定')
  check(os?runs[0].pins.length:runs[0].vectors.length,'程序未产生测试结果')
  return {runs,error:''}
 }catch(e){return {runs:runs.map(()=>({pins:[],vectors:[],log:[]} as ChipRun)),error:(e as Error).message}}
}
