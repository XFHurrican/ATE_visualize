import {FourReference} from './FourReference'
import {useState} from 'react'
import {description,evaluate,items,labels,template,type Item} from './test-items'
import {devices,type Config,type Device} from './simulation'
import './lab.css'

export function ChipEditor({selectChip,selectItem,config,code,edit,item,back,examples}:{selectChip:(chip:Device)=>void,selectItem:(item:Item)=>void,config:Config,code:string,edit:(s:string)=>void,item:Item,back:()=>void,examples:()=>void}){
 const [manual,setManual]=useState(false)
 const [preview,setPreview]=useState<ReturnType<typeof evaluate>>()
 const title=labels[item]
 function update(s:string){edit(s);setPreview(undefined)}
 function run(){setManual(false);setPreview(evaluate(item,code,config))}
 return <div className="vl ph chipCode"><div>
 <div className="vlbar programBar"><strong>测试程序</strong>
 <label>芯片<select aria-label="程序芯片" value={config.chip} onChange={e=>selectChip(e.target.value as Device)}>
 {(Object.keys(devices) as Device[]).map(id=><option key={id} value={id}>{id} · {devices[id].name}</option>)}
 </select></label>
 <label>测试项<select aria-label="程序测试项" value={item} onChange={e=>selectItem(e.target.value as Item)}>
 {items.map(id=><option key={id} value={id}>{labels[id]}</option>)}
 </select></label>
 <button className={manual?"on":""} aria-pressed={manual} style={{marginLeft:"auto"}} onClick={()=>setManual(!manual)}>API 手册</button>
 <button onClick={examples}>16 站示例</button>
 <button className="on" onClick={back}>返回芯片测试</button></div>
 <p>{config.chip} · 四站联动　修改自动应用到当前芯片和测试项，返回后点击「四站运行」。刷新页面后恢复默认。</p>
 <div className={manual?"vlgrid readingApi":"vlgrid"}><div>
 <textarea wrap="off" aria-label="四站测试程序" spellCheck={false} value={code} onChange={e=>update(e.target.value)} onKeyDown={e=>{if(e.ctrlKey&&e.key==='Enter'){e.preventDefault();run()}}}/>
 <div className="vlbar"><button onClick={()=>update(template(item,config.chip))}>恢复默认程序</button>{code===template(item,config.chip)?'默认程序':'已修改'}<button className="on" onClick={run}>▶ 预览四站</button></div>
 <p>Ctrl + Enter 预览 · 使用 Python 受限语法。每次执行后自动释放通道。</p>
 </div>{manual?<FourReference item={item} code={code} close={()=>setManual(false)}/>:<div>
 <article><b>{title}</b><p>{description(item)}</p></article>
 {preview?.error?<article><strong>{preview.error}</strong></article>:preview?.rows.map((rows,i)=>{
 const ok=rows.every(x=>x.pass)
 return <article key={i}><b>Site {i+1}　</b>{ok?<b>PASS</b>:<strong>FAIL</strong>}
 <pre>{rows.map(x=>x.detail).join('\n')}</pre>
 {!!preview.logs[i].length&&<details><summary>执行记录 · {preview.logs[i].length} 步</summary><pre>{preview.logs[i].join('\n')}</pre></details>}</article>
 })}
 </div>}</div></div></div>
}
