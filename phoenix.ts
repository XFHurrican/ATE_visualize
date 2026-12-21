import {interpret,type Value} from './phoenix-python'
import {signatures} from './phoenix.json'

const limits=new Map<string,[number,number,string]>([
 ['EVEN_PIN',[-1,-0.2,'V']],['ODD_PIN',[-1,-0.2,'V']],
 ['ICC_VDD50_Limit',[1,5,'mA']],['ICC_VIN',[1,8,'mA']],
 ['VDD50_Limit',[4.5,6.5,'V']],['VDD15_Limit',[1.35,1.75,'V']],
 ['PB0_freq',[0.4,1.6,'MHz']],['PB0_freq2',[3.4,10,'MHz']],['ADC_offset',[0,32,'code']]
])
const patterns=['mode_flash_bistX','mode_other','mode_rchtrim00','mode_rchtrim11','adjmode','ADC_ENTER','ADC']
for(const p of patterns)limits.set(p,[1,1,'bool'])
const groups=new Map([['EVEN_PIN',['PC0','PB0']],['ODD_PIN',['PC1','PD3']],['MODE_PIN',['PB0','PB4']],['ALL_PIN',['PC0','PB0','PC1','PD3','PB4']]])
const powers=['VDD50','VIN','VDD15']
const defs=new Map(signatures.map(([sig])=>[sig.split('(')[0],sig.split('(')[1].split(')')[0].split(', ').filter(Boolean)]))
type Check={name:string,pin:string,value:string,range:string,pass:boolean}
const display=(x:number)=>String(+x.toPrecision(6))
function requireValue(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg)}
function station(id:number){
 return {id,k:(id-1)%4,failed:false,error:'',checks:[] as Check[],log:[] as string[],connected:new Set<string>(),volts:new Map<string,number>(),drive:new Map<string,string>(),config:new Map<string,string>(),pattern:'',clamped:new Set<string>()}
}
export function simulate(code:string,ids:number[]){
 const rows=ids.map(station)
 const units=new WeakMap<object,string>()
 let calls=0
 try{
 interpret(code,(full,args,kw,line,site)=>{
  requireValue(++calls<=600,'最多执行 600 次调用')
  const active=rows.filter(r=>!r.failed)
  if(full==='print'){
   requireValue(!kw.size,'print 仅支持位置参数')
   const text=args.map(x=>{
    if(Array.isArray(x)){requireValue(x.length<=32&&x.every(v=>typeof v==='number'),'仅支持数字元组');return '('+x.join(', ')+')'}
    requireValue(!(x instanceof Map),'请用站号和引脚索引结果')
    return typeof x==='number'?display(x):String(x)
   }).join(' ')
   requireValue(text.length<=512,'输出过长')
   for(const r of rows)if(site===undefined||site===r.id)r.log.push('› '+text)
   return null
  }
  const name=full.slice(4),params=defs.get(name)
  requireValue(full.startsWith('ate.')&&params,'未知接口 '+full)
  const positional=params.includes('*')?params.indexOf('*'):params.length
  requireValue(args.length===positional,'需要 '+positional+' 个位置参数')
  const keys=params.slice(positional+1).map(x=>x.split('=')[0])
  for(const k of kw.keys())requireValue(keys.includes(k),'未知参数 '+k)
  for(const k of keys)requireValue(kw.has(k)||k==='pin'&&name==='limits.apply','缺少参数 '+k)
  if(name==='sites.active')return active.map(r=>r.id)
  function num(k:string,min:number,max:number){
   const v=kw.get(k)
   requireValue(typeof v==='number'&&v>=min&&v<=max,k+' 需要 '+min+'～'+max)
   return v
  }
  if(kw.has('wait_ms'))num('wait_ms',0,10000)
  if(kw.has('samples'))requireValue(Number.isInteger(num('samples',1,4096)),'samples 需要整数')
  if(kw.has('range_a'))requireValue(num('range_a',0,1.2)>0,'量程必须为正')
  if(kw.has('force_v'))num('force_v',0,10)
  if(kw.has('force_a'))requireValue(Math.abs(num('force_a',-1.2,1.2))<=Number(kw.get('range_a')),'电流超过量程')
  const clamp=kw.get('clamp_a')??kw.get('clamp_v')
  if(kw.has('clamp_a')||kw.has('clamp_v')){
   const max=kw.has('clamp_a')?1.2:10
   requireValue(Array.isArray(clamp)&&clamp.length===2&&clamp.every(x=>typeof x==='number'&&Math.abs(x)<=max)&&Number(clamp[0])<Number(clamp[1]),'钳位需要有序的 (下限, 上限)')
  }
  const output=new Map<number|string,Value>()
  const [first,data]=args
  if(name==='wait_ms')requireValue(typeof first==='number'&&first>=0&&first<=10000,'等待范围 0～10000 ms')
  else if(name==='digital.decode')requireValue(first instanceof Map&&units.get(first)==='bits','需要 capture 结果')
  else requireValue(typeof first==='string'&&first.length>0,'需要资源名称')
  const key=typeof first==='string'?first:''
  const pins=[...new Set(key.split(',').flatMap(p=>groups.get(p.trim())??[p.trim()]))]
  const releasing=kw.get('on')===false||kw.get('force_a')===0&&name==='ppmu.fimv'
  const logLabel='L'+line+' '+name+' '+(name==='wait_ms'?first+' ms':key)
  for(const r of releasing?rows:active){
   const {id,k,volts,connected}=r
   const result=new Map<number|string,Value>()
   function record(pin:string,v:Value,unit:string){
    result.set(pin,v);output.set(id,result);units.set(output,unit)
    r.log.push(logLabel+' · '+pin+' = '+(typeof v==='number'?display(v):String(v))+' '+unit)
   }
   if(name==='limits.apply'){
    const spec=limits.get(key)
    requireValue(spec,'限值表无此项 '+key)
    requireValue(data instanceof Map&&data.has(id),'缺少本站测量数据')
    const [low,high,u]=spec,src=units.get(data)
    const scale=u==='mA'?1000:u==='MHz'?1e-6:1
    requireValue(src===kw.get('unit')&&src===(u==='mA'?'A':u==='MHz'?'Hz':u),'测量单位与限值不匹配')
    const item=data.get(id),values=item instanceof Map?item:new Map([['Pattern',item]])
    const selected=kw.get('pin')
    requireValue(selected===undefined||typeof selected==='string'&&values.has(selected),'未测量指定引脚')
    for(const [p,value] of values){
     if(selected!==undefined&&selected!==p)continue
     const x=u==='MHz'?Number(value)/1e6:Number(value)*scale
     const pass=x>=low&&x<=high&&!r.clamped.has(String(p))
     const check={name:key,pin:String(p),value:display(x)+' '+u,range:low+'～'+high,pass}
     r.checks.push(check)
     r.log.push(logLabel+' '+p+' '+check.value+' '+(pass?'PASS':'FAIL'))
     r.failed ||= !pass
    }
    output.set(id,!r.failed);units.set(output,'bool')
   }else if(name==='wait_ms')r.log.push(logLabel)
   else if(name.startsWith('relay.')){
    const on=kw.get('on')
    requireValue(typeof on==='boolean','on 需要 True 或 False')
    if(!on&&r.failed&&!pins.some(p=>connected.has(p)))continue
    for(const p of pins){
     requireValue((name==='relay.power'?powers:name==='relay.cbit'?['UR_4']:groups.get('ALL_PIN')!).includes(p),'未知通道 '+p)
     if(on)connected.add(p)
     else{connected.delete(p);volts.delete(p);r.drive.delete(p);r.clamped.delete(p)}
    }
    r.log.push(logLabel+(on?' ON':' OFF'))
   }else if(['digital.level','digital.dc','digital.timing','digital.ac'].includes(name)){
    requireValue(resources.get(name)?.includes(key),'未知配置 '+key)
    r.config.set(name,key);r.log.push(logLabel)
   }else if(name==='digital.run'){
    requireValue(patterns.includes(key),'未知向量 '+key)
    const adc=patterns.indexOf(key)>=4
    requireValue(adc?connected.has('PC0')&&volts.has('PC1'):connected.has('PB0')&&r.config.has('digital.timing'),'缺少引脚、激励或时序配置')
    const previous=new Map([['ADC','ADC_ENTER'],['ADC_ENTER','adjmode'],['mode_other','mode_flash_bistX'],['mode_rchtrim00','mode_other']])
    const ok=(volts.get('VDD50')??0)>=3&&(!previous.has(key)||previous.get(key)===r.pattern)&&(adc||(volts.get('VDD15')??0)>=1.35)
    r.pattern=key;output.set(id,ok);units.set(output,'bool');r.log.push(logLabel+' '+(ok?'PASS':'FAIL'))
   }else if(name==='digital.decode'){
    const p=kw.get('pin')
    requireValue(typeof p==='string','pin 需要引脚名')
    const bits=(first as Map<number,Map<string,Value>>).get(id)?.get(String(p))
    requireValue(Array.isArray(bits),'无捕获位')
    record(String(p),bits.reduce<number>((sum,b,j)=>sum+Number(b)*2**j,0),'code')
   }else for(const p of pins){
    if(releasing&&r.failed&&!connected.has(p))continue
    requireValue(connected.has(p),'请先接通 '+p)
    const power=powers.includes(p)
    requireValue(power===(name.startsWith('dps.')||name.startsWith('dcvi.')),'通道类型不匹配 '+p)
    const resistance=p==='VIN'?[1875,1500,1250,750][k]:[1562.5,980,1250,2000][k]
    function bound(x:number){
     const [lo,hi]=clamp as number[]
     const y=Math.min(hi,Math.max(lo,x))
     r.clamped.delete(p)
     if(y!==x){r.clamped.add(p);r.log.push('⚠ '+p+' 钳位')}
     return y
    }
    switch(name){
     case 'dps.force_v':case 'ppmu.fv':{
      const v=Number(kw.get('force_v'))
      const amps=bound(v/resistance)
      const actual=r.clamped.has(p)?amps*resistance:v
      volts.set(p,actual);r.log.push(logLabel+' → '+display(actual)+' V');break
     }
     case 'dps.measure_i':case 'dps.measure_v':
      requireValue(volts.has(p),'请先设压 '+p)
      if(name.endsWith('_i'))record(p,volts.get(p)!/resistance,'A')
      else record(p,volts.get(p)!,'V')
      break
     case 'dcvi.fimv':{
      const vin=volts.get('VIN')
      requireValue(vin!==undefined&&p!=='VIN','需要 VIN 供电及输出通道')
      const nominal=(p==='VDD50'?[5.02,5.1,4.2,5]:[1.5,1.31,1.48,1.55])[k]
      const v=bound(Math.min(nominal,Math.max(0,vin-0.3))+Number(kw.get('force_a'))*10)
      volts.set(p,v);record(p,v,'V');break
     }
     case 'ppmu.fimv':case 'ppmu.fnmv':{
      const ohms=p==='PC0'&&k===1?1000:p==='PD3'&&k===2?12000:6100+100*k+(p==='PB0'?200:0)
      const v=bound(name==='ppmu.fimv'?Number(kw.get('force_a'))*ohms:volts.get(p)??0)
      volts.set(p,v);record(p,v,'V');break
     }
     case 'digital.drive':{
      const state=kw.get('state')
      requireValue(state==='low'||state==='hiz','仅支持 low、hiz')
      r.drive.set(p,state);r.log.push(logLabel+' '+state);break
     }
     case 'counter.frequency':{
      requireValue(p==='PB0'&&r.drive.get(p)==='hiz'&&r.pattern.startsWith('mode_rchtrim'),'PB0 需要高阻与 trim 向量')
      requireValue(kw.get('edge')==='rise'&&kw.get('source')==='VOL','请使用 rise 和 VOL')
      const gate=num('gate_ms',0,10000)/1000
      requireValue(gate>0,'计数窗口过小')
      const hz=(r.pattern.endsWith('00')?[1.2,1.8,1.1,1.4]:[6,5,3,8])[k]*1e6
      record(p,Math.round(hz*gate)/gate,'Hz');break
     }
     case 'digital.capture':{
      requireValue(r.pattern==='ADC'&&p==='PC0','需要 ADC 向量和 PC0')
      const x=Math.min(1023,Math.round((volts.get('PC1')??0)*1023/5)+[12,28,41,9][k])
      record(p,Array.from({length:10},(_,j)=>(x>>j)&1),'bits');break
     }
     default:throw Error('不支持 '+name)
    }
   }
  }
  return output.size?output:null
 })
 }catch(e){for(const r of rows)if(!r.failed)r.error=(e as Error).message}
 return rows.map(({id,checks,log,failed,error})=>({id,checks,log,failed,error}))
}
const resources=new Map([
 ['digital.dc',['RCH_TEST_0V_3P6V_1V_2P3V','ICC_TEST_0V_5V_1P5V_3P5V','OPENSHORT_TEST_0V_0V_0V_0V']],
 ['digital.level',['ALL_PIN_lvl_unload','openshort_lvl_ALL_PIN','MODE_PIN_PB0_PB4_RCH_lvl','rst_lvl']],
 ['digital.ac',['TIMING']],['digital.timing',['TS_ICC','TS1_MODE_PIN_PB0_PB4_1000ns_900ns']]
])





