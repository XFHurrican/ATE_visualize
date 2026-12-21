import {useState,useEffect} from 'react'
import {devices,type Config,type Device} from './simulation'
import type {Net} from './model'
import {ChipEditor} from './ChipEditor'
import {items,labels,evaluate,template,type Item,type Outcome} from './test-items'
export type Trace='power'|'off'|'idle'|'drive'|'sense'|'open'|'short'
type Props={program:(item:Item)=>string,edit:(item:Item,s:string)=>void,editing:boolean,back:()=>void,examples:()=>void,showProgram:()=>void,visible:boolean,site:number,chooseSite:(id:number)=>void,route:(key:Net)=>void,config:Config,change:(value:Config)=>void,signal:(t:Trace)=>void}
type Step={item:Item,out:Outcome,start:number,end:number}
const stations=[0,1,2,3]
const color=(status:string)=>status==='PASS'?'good':status==='FAIL'||status==='错误'?'bad':''
export function Bench({program,edit,editing,back,examples,showProgram,visible,config,change,signal,site,chooseSite,route}:Props){
 const [selected,select]=useState<Item[]>(items)
 const [focus,setFocus]=useState<Item>('OS')
 const [plan,setPlan]=useState<Step[]>([])
 const [tick,seek]=useState(0)
 const [running,run]=useState(false)
 const active=plan.find(x=>tick>=x.start&&tick<x.end)
 const complete=plan.length>0&&!active
 const current=running&&active?active.item:focus
 const last=active??plan.find(x=>x.item===current)
 const index=last?Math.min(tick-last.start,last.end-last.start-1):-1
 const reading=last?.out.rows[site][index]
 const finished=plan.filter(s=>tick>=s.end)
 const errors=finished.filter(s=>s.out.error)
 function status(step:Step|undefined,i:number){
  if(!step)return '—'
  if(tick<step.start)return '等待'
  if(tick<step.end)return running?'运行':'暂停'
  if(step.out.error)return '错误'
  return step.out.rows[i].every(r=>r.pass)?'PASS':'FAIL'
 }
 function summary(i:number){
  if(errors.length)return '错误'
  if(finished.some(s=>status(s,i)==='FAIL'))return 'FAIL'
  return complete?'PASS':plan.length?finished.length+'/'+plan.length:'待机'
 }
 const verdict=running?'运行中':active?'暂停':errors.length?'错误':complete?stations.some(i=>summary(i)==='FAIL')?'FAIL':'PASS':'待机'
 function clear(){run(false);seek(0);setPlan([])}
 useEffect(clear,[config.chip])
 function openProgram(item:Item){setFocus(item);run(false);showProgram()}
 function choose(next:Item[]){clear();select(next)}
 function start(){
  if(running){if(active)setFocus(active.item);run(false);return}
  if(!active){
   let cursor=0
   const steps=items.filter(x=>selected.includes(x)).map(item=>{
    const out=evaluate(item,program(item),config)
    const start=cursor
    cursor+=Math.max(1,out.rows[0].length)
    return {item,out,start,end:cursor}
   })
   setPlan(steps);seek(0)
  }
  run(true)
 }
 useEffect(()=>{if(!visible)run(false)},[visible])
 useEffect(()=>{
  if(!running||!active||!visible)return
  const id=setTimeout(()=>{
   if(tick+1===plan.at(-1)?.end)run(false)
   seek(tick+1)
  },active.item==='Pattern'?250:450)
  return ()=>clearTimeout(id)
 },[active,tick,running,visible,plan])
 useEffect(()=>{
  if(!visible)return
  route(reading?.net??(current==='OS'?'A':'Y'))
  if(!reading){signal('idle');return}
  if(!reading.pass){signal(reading.fault==='开路'?'open':'short');return}
  signal('drive')
  const id=setTimeout(()=>signal('sense'),120)
  return ()=>clearTimeout(id)
 },[visible,reading,current,route,signal])
 const code=program(focus)
 return <>{editing&&<ChipEditor key={config.chip+focus} selectItem={setFocus} selectChip={chip=>change({...config,chip})} item={focus} code={code} edit={s=>{clear();edit(focus,s)}} config={config} back={back} examples={examples}/>}
 <section hidden={!visible} className="bench">
 <div className="line"><strong>芯片测试</strong><em>仿真 · 非实测</em><b className={color(verdict)}>{verdict}</b>
 <button className="programLink" onClick={()=>openProgram(current)}>测试程序</button></div>
 <div className="sites">{stations.map(i=><button key={i} className={i===site?'on':''} onClick={()=>chooseSite(i)}>S{i+1} <b className={color(summary(i))}>{summary(i)}</b></button>)}</div>
 <select aria-label="芯片型号" value={config.chip} onChange={e=>change({...config,chip:e.target.value as Device})}>
 {(Object.keys(devices) as Device[]).map(id=><option key={id} value={id}>TI {id} · {devices[id].name} · {devices[id].pkg}</option>)}</select>
 <div className="line selection"><strong>测试项　{selected.length} / {items.length}</strong>
 <button onClick={()=>choose(selected.length===items.length?[]:items)}>{selected.length===items.length?'取消全选':'全选'}</button>
 <button onClick={()=>choose([current])}>仅选当前</button></div>
 <div className="checklist">
 <div className="checkrow headings"><div>勾选运行 · 点名称选中</div>{stations.map(i=><div key={i}>S{i+1}</div>)}<div>程序</div></div>
 {items.map(item=>{
 const step=plan.find(x=>x.item===item)
 const checked=selected.includes(item)
 return <div key={item} data-item={item} className={'checkrow'+(current===item?' current':'')+(checked?'':' skipped')}>
 <div><input aria-label={'选择 '+labels[item]} type="checkbox" checked={checked} onChange={()=>{setFocus(item);choose(checked?selected.filter(x=>x!==item):[...selected,item])}}/>
 <button aria-pressed={current===item} onClick={()=>{run(false);setFocus(item)}} data-custom={program(item)!==template(item,config.chip)}>{labels[item]}</button></div>
 {stations.map(i=>{
 const text=checked?status(step,i):'跳过'
 return <div key={i} className={color(text)} title={step&&tick>=step.end?step.out.error||step.out.rows[i].map(x=>x.detail).join('\n'):text}>{text}</div>
 })}
 <button className="rowProgram" aria-label={'打开'+labels[item]+'程序'} title={'打开'+labels[item]+'程序'} onClick={()=>openProgram(item)}>代码<span aria-hidden="true">↗</span></button>
 </div>
 })}
 </div>
 <div className="hint" aria-live="polite">{running?'正在运行':'当前程序'} · {labels[current]}　{plan.length?'完成 '+finished.length+' / '+plan.length:'未运行'}</div>
 {errors.map(s=><div className="bad" role="alert" key={s.item}>{labels[s.item]} · {s.out.error}</div>)}
 <div className="line actions"><button onClick={clear}>清空</button><button className="play" disabled={!selected.length} onClick={start}>{running?'暂停测试':active?'继续测试':'四站运行'}</button></div>
 </section></>
}
