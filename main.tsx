import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {setup} from './scene'
import {names} from './model'
import './style.css'
const details=['承载支臂与测试头，提供机械定位。','局部剖开外壳，显示仪器卡笼和上方对接面。','驱动器发送数字激励，比较器采样返回电平。','柔性同轴线连接 PE 卡端口与探针模块。','分组弹簧针压接负载板底面焊盘。','从底面焊盘经过孔和板上布线引至中心焊盘。','弹性触点连接中心焊盘与封装焊球。','单层焊球阵列，对接插座触点。']
const bits=[0,1,0,1,1,0,0,1]
function Test({step,fail}:{step:number,fail:boolean}){
 const response=bits.map((b,i)=>fail&&i===4?0:b)
 const path=(a:number[],y:number)=>a.map((b,i)=>(i?'V':'M0 ')+(y-b*18)+'H'+(i+1)*30).join('')
 return <article><strong>数字回环 · 示意</strong><span>{step===3?(response.every((b,i)=>b===bits[i])?'PASS':'FAIL · 第 5 位') :['待机','发送激励','采集响应'][step]}</span>
 <svg viewBox="0 0 300 85"><text y="26">激励</text><text y="66">响应</text>
 <g transform="translate(50 0)">{bits.map((_,i)=><path key={i} stroke="#34485d" d={'M'+30*i+' 0v80'}/>)}
 {step>0&&<path d={path(bits,30)} stroke="cyan"/>}{step>1&&<path transform="translate(5 0)" d={path(response,70)} stroke="#ffbf60"/>}
 {step===3&&fail&&<rect x="125" y="43" width="30" height="34" fill="#ff555555"/>}</g></svg></article>}
function App(){
 const ref=useRef<HTMLDivElement>(null),api=useRef<ReturnType<typeof setup>|null>(null)
 const [f,set]=useState(82),[play,toggle]=useState(false),[sel,choose]=useState(-1),[trace,show]=useState(true),[test,open]=useState(false),[step,stage]=useState(0),[fail,fault]=useState(false)
 function focus(i:number){choose(i);api.current?.frame(i)}
 useEffect(()=>{api.current=setup(ref.current!,focus)},[])
 useEffect(()=>api.current?.explode(f/100),[f])
 useEffect(()=>api.current?.trace(trace,step===2),[trace,step])
 useEffect(()=>{if(!play)return
 const from=f===100?0:f,start=performance.now()
 let id=0
 function tick(t:number){const n=Math.min(100,Math.round(from+(t-start)/55));set(n);if(n===100)toggle(false);else id=requestAnimationFrame(tick)}
 id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id)},[play])
 useEffect(()=>{if(step===1||step===2){const id=setTimeout(()=>stage(step+1),1700);return()=>clearTimeout(id)}},[step])
 return <><header><b>ATE</b> 通道透视 <small>封装终测 / 交互模型</small><button className={trace?'on':''} onClick={()=>show(!trace)}>◉ 通道追踪</button><button onClick={()=>{open(!test);stage(0)}}>{test?'关闭演示':'测试演示'}</button></header>
 <main ref={ref}>{[7,6,5,4,2].map(i=><button key={i} data-i={i} onClick={()=>focus(i)}>{names[i]}</button>)}</main>
 <aside><strong>{sel<0?'整机视图':names[sel]}</strong><p>{sel<0?'拖动旋转 · 滚轮缩放 · 点击部件聚焦':details[sel]}</p><button onClick={()=>focus(-1)}>↺ 恢复视角</button></aside>
 {test&&<section><Test step={step} fail={fail}/><label><input type="checkbox" checked={fail} disabled={step===1||step===2} onChange={()=>{fault(!fail);stage(0)}}/> 注入故障</label><button disabled={step===1||step===2} onClick={()=>{stage(1);show(true)}}>运行测试</button></section>}
 <footer><nav>{names.map((name,i)=><button key={i} className={i===sel?'on':''} onClick={()=>focus(i)}>{name}</button>)}</nav>
 <div><button className="play" onClick={()=>toggle(!play)}>{play?'Ⅱ 暂停':'▶ 播放'}</button><button onClick={()=>{toggle(false);set(0);focus(-1)}}>复位</button>装配<input aria-label="爆炸进度" type="range" value={f} onChange={e=>{toggle(false);set(+e.target.value)}}/>爆炸 <b>{f}%</b></div></footer></>}
createRoot(document.getElementById('root')!).render(<App/>)
