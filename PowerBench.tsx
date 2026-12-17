import {useState,useEffect,useMemo} from 'react'
import {compile,demo,limited} from './power'
import {devices,type Device} from './simulation'
import type {Trace} from './Bench'

export function PowerBench({site,choose,chip,change,signal,focus,setVector}:{
 site:number,choose:(i:number)=>void,chip:Device,change:(chip:Device)=>void,
 setVector:(v:boolean)=>void,signal:(phase:Trace)=>void,focus:(id:number)=>void
}){
 const [code,edit]=useState(demo),[cursor,seek]=useState(0),[running,run]=useState(false)
 useEffect(()=>{run(false);seek(0)},[chip])
 const result=useMemo(()=>{
   try{return {frames:compile(code,chip),error:''}}
   catch(e){return {frames:compile(demo,chip).slice(0,1),error:(e as Error).message}}
 },[code,chip])
 const {frames,error}=result
 const last=frames.length-1,frame=frames[cursor],row=frame.rows[site]
 function jump(i:number){run(false);seek(i)}
 function load(s:string){jump(0);edit(s)}
 function step(){
   const start=cursor===last?1:cursor+1
   let end=start
   while(end<last&&frames[end+1].line===frames[start].line)end++
   jump(end)
 }
 useEffect(()=>{
   if(!running)return
   if(cursor===last){run(false);return}
   const timer=setTimeout(()=>seek(cursor+1),frame.vector?360:frame.label==='读数'?650:145)
   return ()=>clearTimeout(timer)
 },[running,cursor,last,frame])
 useEffect(()=>setVector(frame.vector),[frame.vector,setVector])
 useEffect(()=>{signal(!frame.set?'off':row.fail||row.state==='CC'?'short':'power')},[frame,row,signal])
 const samples=frames.map(f=>f.rows[site])
 const vmax=Math.max(1,...frames.map(f=>f.set))
 const imax=Math.max(.01,...samples.map(r=>Math.max(r.supply,r.icc)))
 const x=(i:number)=>48+299*i/Math.max(1,last)
 const line=(values:number[],top:number,scale:number)=>values.slice(0,cursor+1).map((val,i)=>
   (i?'L':'M')+x(i)+' '+(top+43-43*val/scale)).join(' ')
 const firstVector=frames.findIndex(f=>f.vector)
 const vectors=frames.map((f,i)=>({f,i})).filter(({f})=>f.vector)
 const drops=vectors.map(({f})=>Math.max(0,(f.set-f.rows[site].v)*1000))
 const scale=Math.max(.001,...drops)
 const detail=frame.vector||frame.label==='读数'
 const measured=frames.slice(0,cursor+1).map((f,i)=>({f,i})).filter(({f})=>f.label==='读数')
 return <section className="bench power">
 <div className="line"><strong>DPS 调试</strong><em>四站仿真</em><b className={row.fail?'bad':''}>{frame.label}</b></div>
 <div className="line">
 <select aria-label="DPS 芯片" value={chip} onChange={e=>{jump(0);change(e.target.value as Device)}}>
 {Object.keys(devices).map(id=><option key={id}>{id}</option>)}</select>
 <button onClick={()=>focus(8)}>查看 DPS 板</button><button onClick={()=>focus(-1)}>整机</button></div>
 <table><thead><tr>{['Site','VCC / V','DPS / mA','ICC / mA','状态','AB→Y'].map(s=><th key={s}>{s}</th>)}</tr></thead>
 <tbody>{frame.rows.map((r,i)=><tr key={i} onClick={()=>choose(i)} className={site===i?'current':''}>
 <td>S{i+1}</td><td>{r.v.toFixed(5)}</td><td>{r.supply.toFixed(3)}</td><td>{r.icc.toFixed(3)}</td>
 <td className={r.fail||r.state==='CC'?'bad':'good'}>{r.state}</td><td>{r.bit}</td></tr>)}</tbody></table>
 <div className="line"><b>S{site+1} · {frame.t.toFixed(3)} µs</b><small>设定 {frame.set.toFixed(2)} V · 限流 {row.limit} mA</small></div>
 <div className="legend">● VCC　<i>● DPS 输出</i>　<u>● DUT ICC</u>　{detail&&frame.set>0?'压降 '+((frame.set-row.v)*1000).toFixed(3)+' mV':''}</div>
 <svg viewBox="0 0 354 134" aria-label="供电时序">
 {frames.map((f,i)=><rect key={i} fill={f.vector?'#243a50':'#0a1622'} x={x(i)-150/Math.max(last,1)} y="4" width={301/Math.max(last,1)} height="108"/>)}
 {[4,47,69,112].map(y=><path key={y} stroke="#35465a" d={'M48 '+y+'H347'}/>)}
 <text y="14">{vmax.toFixed(1)} V</text><text y="48">0</text><text y="78">{imax.toFixed(2)}</text><text y="94">mA</text><text y="112">0</text>
 <path stroke="#54f3ed" d={line(samples.map(s=>s.v),4,vmax)}/>
 <path stroke="#ffbd67" d={line(samples.map(s=>s.supply),69,imax)}/>
 <path stroke="#ae97ff" d={line(samples.map(s=>s.icc),69,imax)}/>
 <path stroke="#edf9ff" strokeDasharray="3 3" d={'M'+x(cursor)+' 3v111'}/>
 <text x="48" y="129">采样序号</text>{firstVector>0&&<text x={Math.min(x(firstVector),267)} y="129">Pattern</text>}
 </svg>
 {vectors.length>0&&<div className="zoom">
 <div>向量压降 · mV <small>峰值 {cursor<firstVector?'—':Math.max(...drops.slice(0,vectors.filter(v=>v.i<=cursor).length)).toFixed(3)}</small></div>
 <div className="bars">{vectors.map(({i},j)=><button key={i} title={'向量 '+(j+1)} onClick={()=>jump(i)} className={cursor===i?'on':''}><i style={{height:(i<=cursor?drops[j]/scale*23:0)+'px'}}/>{j+1}</button>)}</div></div>}
 <input aria-label="供电采样点" type="range" min="0" max={last} value={cursor} onChange={e=>jump(+e.target.value)}/>
 <div className="line"><strong>调试脚本</strong><button onClick={()=>load(demo)}>正常上电</button><button onClick={()=>load(limited)}>S2 限流</button></div>
 <div className="script-note" role="note">Python 风格示例仅用于说明测试流程，并非实际 ATE 测试代码。</div>
 <textarea aria-label="调试脚本" spellCheck={false} value={code} onChange={e=>load(e.target.value)}/>
 <div className={error?'bad':'log'} role="status">{error||(!cursor?'就绪 · Python 风格指令，单步按行执行':'L'+frame.line+' › '+frame.command+'　'+(frame.rows.some(r=>r.fail)?'欠压拦截':cursor===last?'完成':' '))}</div>
 {measured.map(({f,i})=><button key={i} className="readout" onClick={()=>jump(i)}>L{f.line}　S{site+1}　{f.rows[site].v.toFixed(5)} V　{f.rows[site].supply.toFixed(3)} mA　{f.rows[site].fail?'欠压':f.rows[site].state}</button>)}
 <details><summary>指令与电源模型</summary>
 dps.configure(V, mA) 设置 3–3.6 V 和 0.1–100 mA；dps.limit(站号, mA) 覆盖单站。dps.on(ms) 线性上电，wait_us(µs) 等待，pattern.run(MHz, pF) 运行八个向量。measure() 记录当前样点，dps.off() 理想下电。仅解释这些指令，修改脚本重置进度。
 <p>CV 恒压，CC 限流。低于目标 95% 的站跳过本轮 Pattern。每站约 1.1 µF 去耦，回路电阻 0.32–0.515 Ω。显示 DUT 端 VCC、样点末 DPS 电流与周期平均 ICC。横轴按样点等距，时间见上方。点击行切换站点，点击读数回看。</p></details>
 <div className="line actions"><button onClick={()=>jump(0)}>复位调试</button><button disabled={!!error} onClick={step}>单步</button>
 <button className="play" disabled={!!error} onClick={()=>{if(!running&&(!cursor||cursor===last))seek(1);run(!running)}}>{running?'暂停脚本':cursor&&cursor!==last?'继续脚本':'运行脚本'}</button></div>
 </section>
}
