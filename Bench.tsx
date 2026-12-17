import {sites,type Net} from './model'
import {useState,useEffect} from 'react'
import {devices,pattern,continuity,type Config,type Device,type Mode} from './simulation'

type Trace='power'|'off'|'idle'|'drive'|'sense'|'open'|'short'
type Props={site:number,chooseSite:(id:number)=>void,route:(key:Net)=>void,config:Config,change:(value:Config)=>void,signal:(t:Trace)=>void}
export type {Trace}
export function Bench({config,change,signal,site,chooseSite,route}:Props){
 const {chip,mode,rate,load}=config
 const [faults,setFaults]=useState(sites.map(()=>"正常"))
 const fault=faults[site]
 const os=mode==='OS'
 const runs=faults.map((f,i)=>({
    pins:continuity(f).map(p=>({...p,voltage:p.result==="PASS"?p.voltage-.002*i:p.voltage})),
    vectors:pattern({...config,fault:f}).map(v=>({...v,current:v.current*(1+i*.01),voltage:v.voltage+.001*i}))
 }))
 const {pins,vectors}=runs[site]
 const samples=os?pins:vectors
 const [index,seek]=useState(-1)
 const [running,run]=useState(false)
 const [count,record]=useState(0)
 const active=samples[index]
 const complete=count===samples.length
 const rows=samples.slice(0,count)
 const failed=rows.some(r=>r.result!=='PASS')
 const avg=rows.reduce((sum,r)=>sum+r.current,0)/(count||1)
 function update(next:Partial<Config>){
   if(next.mode)setFaults(sites.map(()=>"正常"))
   else if(next.fault)setFaults(faults.map((f,i)=>i===site?next.fault!:f))
   run(false);seek(-1);record(0);change({...config,...next,fault:"正常"})
 }
 function start(){
   if(running){run(false);return}
   if(complete){seek(0);record(1)}
   else {seek(count);record(count+1)}
   run(true)
 }
 useEffect(()=>{
   if(!running)return
   const timer=setTimeout(()=>{
     if(complete)run(false)
     else {seek(count);record(count+1)}
   },os?1050:520)
   return ()=>clearTimeout(timer)
 },[count,running,os,complete])
 useEffect(()=>{
   route(os&&index>=0?pins[index].pin as Net:os?"A":"Y")
   if(!active){signal('idle');return}
   const status=active.result
   signal(status==="FAIL"?"short":status==='开路'?'open':status==='短路'?'short':'drive')
   if(!running||status==='FAIL'||status==='开路'||status==='短路')return
   const id=setTimeout(()=>signal('sense'),os?520:260)
   return ()=>clearTimeout(id)
 },[index,running,signal,active?.result,os,route,site])
 const tracks=os?[{label:'Vpin',values:pins.map(p=>-p.voltage/1.5),color:'#ffcb78'}]:
 ['A','B','期望 Y','采样 Y','ICC'].map((label,k)=>({label,color:['#8cb1ff','#8cb1ff','#91e4b0','#ffcb78','#48f4ff'][k],
 values:vectors.map(v=>[+v.ab[0],+v.ab[1],v.expected,v.y,v.current/Math.max(...vectors.map(x=>x.current))][k])}))
 const pitch=280/samples.length
 const verdict=running?'运行中':complete?(failed?'FAIL':'PASS'):count?'暂停':'待机'
 return <section className="bench">
 <div className="line"><strong>芯片测试</strong><em>仿真 · 非实测</em><b className={failed?'bad':''}>{verdict}</b></div>
 <div className="sites">{runs.map((r,i)=>{
   const data=os?r.pins:r.vectors
   const fail=data.slice(0,count).some(row=>row.result!=='PASS')
   const current=data[index]
   return <button key={i} className={i===site?'on':''} onClick={()=>chooseSite(i)}>
     S{i+1} <b className={fail?'bad':''}>{fail?'FAIL':complete?'PASS':count?count+'/'+data.length:'待机'}</b>
     <small>{current?(os?current.voltage.toFixed(3)+' V':current.current.toFixed(3)+' mA'):'—'}</small>
   </button>
 })}</div>
 <div className="hint">四站同步 · 选中 S{site+1} · 故障仅注入本站</div>
 <select aria-label="芯片型号" value={chip} onChange={e=>update({chip:e.target.value as Device})}>
 {(Object.keys(devices) as Device[]).map(id=><option key={id} value={id}>TI {id} · {devices[id].name} · {devices[id].pkg}</option>)}</select>
 <div className="line">{(['OS','Pattern'] as Mode[]).map(m=><button key={m} className={mode===m?'on':''} onClick={()=>update({mode:m,fault:'正常'})}>{m==='OS'?'OS 开短路':'Pattern 功能'}</button>)}</div>
 <div className="line">
 {os?<small>VCC 0 V · 强制 −100 µA</small>:<>
 <select aria-label="向量速率" value={rate} onChange={e=>update({rate:+e.target.value})}>{[1,5,10,20].map(r=><option value={r} key={r}>{r} MHz</option>)}</select>
 <select aria-label="输出负载" value={load} onChange={e=>update({load:+e.target.value})}>{[5,15,30,50].map(l=><option value={l} key={l}>{l} pF</option>)}</select></>}
 <select aria-label="故障注入" value={fault} onChange={e=>update({fault:e.target.value})}>{(os?['正常','开路','短路']:['正常','响应翻转']).map(f=><option key={f} value={f}>{f==='正常'?'正常':os?'B 脚'+f:'第 5 位翻转'}</option>)}</select>
 </div>
 <div className="line metrics">
 <div>{os?'测试脚':'向量 · '+1000/rate+' ns'}<b>{active?(os?pins[index].pin:'#'+(index+1)):'—'}</b></div>
 <div>{os?'引脚电压':'Y 电压'}<b>{active?active.voltage.toFixed(3)+' V':'—'}</b></div>
 <div>{os?'PMU 电流':'周期 ICC'}<b>{active?(os?active.current*1000+' µA':active.current.toFixed(3)+' mA'):'—'}</b></div></div>
 <svg viewBox={'0 0 340 '+(tracks.length*24+24)}>
 {samples.map((_,i)=><g key={i}><rect x={54+pitch*i} width={pitch} height={tracks.length*24} fill={i===index?'#174c59':i%2?'#122333':'#0b1622'}/><text x={54+pitch*(i+.5)} y={tracks.length*24+15} textAnchor="middle">{os?pins[i].pin:i+1}</text></g>)}
 {tracks.map(({label,color,values},k)=><g key={label} transform={'translate(0 '+k*24+')'}><text y="16">{label}</text>
 <path stroke={color} d={values.slice(0,count).map((n,i)=>(i?'V':'M54 ')+(os?4+n*16:20-n*16)+'H'+(54+(i+1)*pitch)).join('')}/></g>)}
 </svg>
 <small>{os?'Vpin 向下为负 · 合格窗 −0.90 至 −0.20 V':'VCC 3.3 V · 已采平均 ICC '+(count?avg.toFixed(3)+' mA':'—')+' · Cpd '+devices[chip].cpd+' pF'}</small>
 <table><thead><tr>{(os?['引脚','Vpin / V','I / µA','判定']:['#','AB','期望/读回','Y / V','ICC / mA','判定']).map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{samples.map((row,i)=><tr key={i} className={index===i?'current':''} onClick={()=>{if(i<count){run(false);seek(i)}}}>
 {'pin' in row?<td>{row.pin}</td>:<><td>{i+1}</td><td>{row.ab}</td><td>{row.expected} / {i<count?row.y:'—'}</td></>}
 <td>{i<count?row.voltage.toFixed(os?3:2):'—'}</td><td>{i<count?(os?row.current*1000:row.current.toFixed(3)):'—'}</td>
 <td className={i<count?(row.result==='PASS'?'good':'bad'):''}>{i<count?row.result:'—'}</td></tr>)}</tbody></table>
 <details><summary>模型与判限 · 点击数据行回看</summary>
 {os?'逐脚负向恒流示意。开路时达到 −1.5 V 钳位，短路时接近 0 V。阈值及读数为教学设定。':'按输出翻转估算各周期平均供电电流，静态假设 3 µA。每个边沿计 Cpd/2，上升沿另计负载。模拟低电平 ≤0.8 V，高电平 ≥2.3 V。未模拟瞬时尖峰。'}
  四站同步采样。示意偏差按站序递增，OS 正常电压每站减 2 mV，Pattern 电流每站加基准值的 1%。追踪选中站的当前 OS 脚或 Y。<a href={'https://www.ti.com/lit/ds/symlink/'+chip.toLowerCase()+'.pdf'} target="_blank" rel="noreferrer">TI 数据手册</a></details>
 <div className="line actions"><button onClick={()=>update({})}>清空</button><button className="play" onClick={start}>{running?'暂停测试':complete?'重新测试':count?'继续测试':'四站运行'}</button></div>
 </section>
}
