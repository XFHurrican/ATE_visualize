import {useState} from 'react'
import {conventions,reference,related} from './four-reference'
import type {Item} from './test-items'

export function FourReference({item,code,close}:{item:Item,code:string,close:()=>void}){
 const [query,search]=useState('')
 const [all,setAll]=useState(false)
 const local=related(item,code)
 const term=query.trim().toLowerCase()
 const entries=(term||all?reference:local).filter(e=>!term||JSON.stringify(e).toLowerCase().includes(term))
 return <div className="apiPane" aria-label="四站 API 手册" role="region">
 <div className="vlbar"><b>四站 API 手册</b><a href="./phoenix.html#four" target="_blank" rel="noreferrer">完整离线版 ↗</a>
 <button onClick={close}>返回结果</button></div>
 <input type="search" aria-label="搜索四站接口" placeholder="搜索全部接口、参数、单位或中文说明" value={query} onChange={e=>search(e.target.value)}/>
 <div className="vlbar">
 <button className={!all&&!term?'on':''} onClick={()=>{setAll(false);search('')}}>当前程序 · {local.length}</button>
 <button className={all&&!term?'on':''} onClick={()=>{setAll(true);search('')}}>全部 · {reference.length}</button>
 {term&&<small>找到 {entries.length} 项</small>}</div>
 <details><summary>调用规则、单位和四站返回格式</summary>{conventions.map(t=><p key={t}>{t}</p>)}</details>
 {entries.map(e=><details key={e.name} className="apiEntry" open={entries.length===1}>
 <summary><code>{e.name}</code>　{e.title}</summary>
 <pre>{e.signature}</pre>
 <p>默认使用　{e.scope}</p>
 <b>参数与单位</b>
 {!e.params.length&&<p>无参数</p>}
 {e.params.map(([name,type,meaning])=><div key={name} className="apiParam"><code>{name}</code>　{type}<br/>{meaning}</div>)}
 <p><b>返回值</b>　{e.result}</p><p>{e.note}</p>
 <b>调用片段</b><pre>{e.example}</pre></details>)}
 {!entries.length&&<p>没有匹配项，可试试 FIMV、采样或 threshold_v。</p>}
 </div>
}
