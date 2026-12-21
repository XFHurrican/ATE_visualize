import {useState} from 'react'
import {simulate} from './phoenix'
import {programs,signatures} from './phoenix.json'
import './lab.css'

const titles=['ICC 入门','OS 开短路','ICC 双电源','LDO 稳压','RCH 测频','ADC 捕获']
const all=Array.from({length:16},(_,i)=>i+1)
const first=all.slice(0,4)
const initial=/^#lab-[0-5]$/.test(location.hash)?Number(location.hash.at(-1)):0
export function Lab({back}:{back:()=>void}){
 const [ids,select]=useState(first)
 const [sample,pick]=useState(initial)
 const [code,edit]=useState(programs[initial])
 const [rows,show]=useState(()=>simulate(programs[initial],first))
 const [filter,setFilter]=useState(false)
 const errors=rows.filter(r=>r.error).length
 const fails=rows.filter(r=>r.failed).length
 const passed=rows.filter(r=>!r.error&&!r.failed&&r.checks.length).length
 function execute(src=code){show(simulate(src,ids));setFilter(false)}
 function choose(next:number[]){select(next);show([]);setFilter(false)}
 return <div className="vl ph"><div>
 <div className="vlbar"><strong>Phoenix　/　16 站独立示例</strong>
 <a href="./phoenix.html" target="_blank" rel="noreferrer">Python API 手册 ↗</a><button onClick={back}>返回四站程序</button>
 </div>
 <p>Phoenix Python 受限语法 · 独立教学模型，每四站重复一组模拟样本。选择示例会替换代码并运行。失败站停止后续测量，结束后自动释放。</p>
 <div className="vlbar">{titles.map((title,j)=><button key={j} className={sample===j?'on':''} onClick={()=>{pick(j);edit(programs[j]);execute(programs[j])}}>{title}</button>)}</div>
 <div className="vlgrid"><div>
 <textarea wrap="off" aria-label="测试程序" spellCheck={false} value={code} onChange={e=>{edit(e.target.value);show([])}} onKeyDown={e=>{if(e.ctrlKey&&e.key==='Enter'&&ids.length)execute()}}/>
 <div className="vlbar">Site · {ids.length}/16 <button onClick={()=>choose(first)}>前 4 站</button><button onClick={()=>choose(ids.length===16?[]:all)}>{ids.length===16?'清空':'全选'}</button>
 <button disabled={!ids.length} className="on" onClick={()=>execute()}>▶ 运行</button></div>
 <div className="phsites">{all.map(i=><button key={i} aria-pressed={ids.includes(i)} className={ids.includes(i)?'on':''} onClick={()=>choose(ids.includes(i)?ids.filter(x=>x!==i):[...ids,i].sort((a,b)=>a-b))}>{i}</button>)}</div>
 <p>{!ids.length?'至少选择一个 Site':'Ctrl + Enter 运行 · 修改代码或站点后请重新运行'}</p>
 <details><summary>接口速查 · {signatures.length}</summary>{signatures.map(([sig,,note])=><div key={sig}><code>ate.{sig}</code><br/>{note}</div>)}</details>
 </div><div>
 <div className="vlbar phstats" aria-live="polite">{!rows.length?'等待运行…':<><b>{passed} PASS</b><strong>{fails} FAIL　{errors} ERROR</strong><label><input type="checkbox" checked={filter} onChange={e=>setFilter(e.target.checked)}/>仅异常</label></>}</div>
 {filter&&rows.length>0&&!fails&&!errors&&'未发现异常'}
 {rows.filter(r=>!filter||r.failed||r.error).map(r=><article key={r.id}>
 <div className="vlbar"><b>Site {r.id}</b>{r.error?<strong>ERROR</strong>:r.failed?<strong>FAIL · 已停测</strong>:r.checks.length?<b>PASS</b>:'未判定'}</div>
 {r.error&&<strong>{r.error}</strong>}
 {!!r.checks.length&&<table><thead><tr><th>测试项 / 引脚</th><th>实测</th><th>限值</th><th>判定</th></tr></thead>
 <tbody>{r.checks.map((c,i)=><tr key={i}><td>{c.name}{c.pin!=='Pattern'&&<span> · {c.pin}</span>}</td><td>{c.value}</td><td>{c.range}</td><td>{c.pass?<b>PASS</b>:<strong>FAIL</strong>}</td></tr>)}</tbody></table>}
 {r.log.filter(l=>l.startsWith('›')||l.startsWith('⚠')).map((l,i)=><code key={i}>{l}<br/></code>)}
 <details open={!r.checks.length}><summary>执行日志 · {r.log.length}</summary><pre>{r.log.join('\n')}</pre></details>
 </article>)}</div></div>
 </div></div>
}

