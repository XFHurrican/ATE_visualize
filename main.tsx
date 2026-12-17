import {Board} from './Board'
import type {Net} from './model'
import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {setup} from './scene'
import {names} from './model'
import './style.css'
const details=['承载支臂与测试头，提供机械定位。','局部剖开外壳，显示仪器卡笼和上方对接面。','驱动器发送数字激励，比较器采样返回电平。','柔性同轴线连接 PE 卡端口与探针模块。','分组弹簧针压接负载板底面焊盘。','从底面焊盘经过孔和板上布线引至中心焊盘。','弹性触点连接中心焊盘与封装焊球。','四站 YZP 五球封装，1=A，2=B，3=GND，4=Y，5=VCC。']
import {Bench,type Trace} from './Bench'
import {initial} from './simulation'
function App(){
 const ref=useRef<HTMLDivElement>(null),api=useRef<ReturnType<typeof setup>|null>(null)
 const [f,set]=useState(82),[play,toggle]=useState(false),[sel,choose]=useState(-1),[trace,show]=useState(true),[test,open]=useState(false),[config,change]=useState(initial),[phase,signal]=useState<Trace>('idle')
 const [manual,setManual]=useState<Net>('A')
 const [site,chooseSite]=useState(0),[net,route]=useState<Net>('A'),[board,diagram]=useState(false)
 function focus(i:number){choose(i);api.current?.frame(i)}
 useEffect(()=>{api.current=setup(ref.current!,focus)},[])
 useEffect(()=>api.current?.channel(site,board||!test?manual:net),[site,net,board,manual,test])
 useEffect(()=>api.current?.explode(f/100),[f])
 useEffect(()=>api.current?.trace(trace,board?'idle':phase),[trace,phase,board])
 useEffect(()=>{if(!play)return
 const from=f===100?0:f,start=performance.now()
 let id=0
 function tick(t:number){const n=Math.min(100,Math.round(from+(t-start)/55));set(n);if(n===100)toggle(false);else id=requestAnimationFrame(tick)}
 id=requestAnimationFrame(tick);return()=>cancelAnimationFrame(id)},[play])
 return <><header><b>ATE</b> 通道透视 <small>封装终测 / 交互模型</small><button onClick={()=>{diagram(!board);show(true)}}>LB 电路</button><button className={trace?'on':''} onClick={()=>show(!trace)}>◉ 通道追踪</button><button onClick={()=>{diagram(false);open(!test);signal('idle');if(!test)show(true)}}>{test?'关闭测试':'芯片测试'}</button></header>
 <main className={test||board?"testing":""} ref={ref}>{[7,6,5,4,2].map(i=><button key={i} data-i={i} onClick={()=>focus(i)}>{i===7?'S'+(site+1)+' · '+(board||!test?manual:net):names[i]}</button>)}</main>
 <aside><strong>{sel<0?'整机视图':names[sel]}</strong><p>{sel<0?'拖动旋转 · 滚轮缩放 · 点击部件聚焦':details[sel]}</p><button onClick={()=>focus(-1)}>↺ 恢复视角</button></aside>
 {board&&<Board site={site} net={manual} select={(id,n)=>{chooseSite(id);setManual(n)}} close={()=>diagram(false)}/>}
 {test&&<Bench site={site} chooseSite={chooseSite} route={route} config={config} change={change} signal={signal}/>} <footer className={test||board?"testing":""}><nav>{names.map((name,i)=><button key={i} className={i===sel?'on':''} onClick={()=>focus(i)}>{name}</button>)}</nav>
 <div><button className="play" onClick={()=>toggle(!play)}>{play?'Ⅱ 暂停':'▶ 播放'}</button><button onClick={()=>{toggle(false);set(0);focus(-1)}}>复位</button>装配<input aria-label="爆炸进度" type="range" value={f} onChange={e=>{toggle(false);set(+e.target.value)}}/>爆炸 <b>{f}%</b></div></footer></>}
createRoot(document.getElementById('root')!).render(<App/>)



