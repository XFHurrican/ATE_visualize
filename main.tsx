import {Lab} from './Lab'
import {template} from './test-items'
import {Board} from './Board'
import type {Net} from './model'
import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {setup} from './scene'
import {names,pins} from './model'
import './style.css'
const details=['承载支臂与测试头，提供机械定位。','局部剖开外壳，显示仪器卡笼和上方对接面。','驱动器发送数字激励，比较器采样返回电平。','柔性同轴线连接 PE 卡端口与探针模块。','分组弹簧针压接负载板底面焊盘。','从底面焊盘经过孔和板上布线引至中心焊盘。','弹性触点连接负载板焊盘与芯片端子。','1=A，2=B，3=GND，4=Y。','四路 DPS 独立供电，红色为 VCC，深色为回流线。']
import {Bench,type Trace} from './Bench'
import {initial,devices,type Device} from './simulation'
function App(){
 const [test,open]=useState(true)
 const [overlay,setOverlay]=useState(()=>/^#lab-[0-5]$/.test(location.hash))
 const [examples,setExamples]=useState(overlay)
 const [drafts,setDrafts]=useState<Record<string,string>>({})
 function showProgram(){
   api.current?.play(false);toggle(false)
   setExamples(false);setOverlay(true)
 }
 function closeTest(){open(false);signal('idle')}
 useEffect(()=>{
   if(!test)return
   function escape(e:KeyboardEvent){
     if(e.key==='Escape'){
       if(overlay&&examples)setExamples(false)
       else if(overlay)setOverlay(false)
       else closeTest()
     }
   }
   window.addEventListener('keydown',escape)
   return ()=>window.removeEventListener('keydown',escape)
 },[test,overlay,examples])
 const ref=useRef<HTMLDivElement>(null),api=useRef<ReturnType<typeof setup>|null>(null)
 const [f,set]=useState(82),[play,toggle]=useState(false),[sel,choose]=useState(-1),[trace,show]=useState(true),[config,change]=useState(initial),[phase,signal]=useState<Trace>('idle')
 const [chosen,pick]=useState<Net>('A')
 const [manual,setManual]=useState<Net>('A')
 const [site,chooseSite]=useState(0),[net,route]=useState<Net>('A'),[board,diagram]=useState(false)
 const {kit,pkg}=devices[config.chip]
 const active=board||!test?manual:net
 const automatic=test&&!board
 const pe=automatic?net:chosen
 const supply=active==='GND'?'GND':'VCC'
 function selectManual(n:Net){
   setManual(n)
   if(n!=='VCC'&&n!=='GND')pick(n)
 }
 function focus(i:number){if(i===8){setManual('VCC');show(true)}choose(i);api.current?.frame(i)}
 useEffect(()=>{api.current=setup(ref.current!,focus,percent=>{set(percent);if(percent===100)toggle(false)})},[])
 useEffect(()=>api.current?.channel(site,active,pe,kit),[site,active,pe,kit])

 useEffect(()=>api.current?.trace(trace,board?'idle':phase,false,false),[trace,phase,board])
 function playPause(){api.current?.play(!play);toggle(!play)}
 function scrub(percent:number){toggle(false);api.current?.scrub(percent)}
 return <><header inert={overlay}><b>ATE</b><div className="brand-title">通道透视</div>
 <label className="kit"><span>测试套件</span><select aria-label="测试套件" value={config.chip} onChange={e=>change({...config,chip:e.target.value as Device})}>
 {(Object.keys(devices) as Device[]).map(chip=><option key={chip} value={chip}>{chip} · {devices[chip].name} · {devices[chip].pkg}</option>)}
 </select></label>
 <button onClick={()=>{closeTest();diagram(!board);show(true)}}>LB 电路</button>
 <button className={test?'on':''} aria-pressed={test} onClick={()=>{
   if(test){closeTest();return}
   api.current?.play(false);toggle(false);diagram(false);signal('idle');show(true);open(true)
 }}>{test?'关闭测试':'芯片测试'}</button>
 </header>
 {overlay&&examples&&<Lab back={()=>setExamples(false)}/>}
 <main inert={overlay} className={test||board?"testing":""} ref={ref}>{[7,6,5,4,2].map(i=><button key={i} data-i={i} onClick={()=>focus(i)}>{i===7?'S'+(site+1)+' · DUT':names[i]}</button>)}
 <button aria-pressed={trace} className={'traceToggle'+(trace?' on':'')} onClick={()=>show(!trace)}>◉ 通道追踪</button>
 {trace&&<div className="path-key">
 <b>S{site+1}</b>
 <label>PE {automatic?<strong>{pe}</strong>:<select aria-label="PE 信号" value={pe} onChange={e=>{const n=e.target.value as Net;pick(n);if(active!=='GND'&&active!=='VCC')setManual(n)}}>{pins.map(n=><option key={n}>{n}</option>)}</select>}</label>
 <span>DPS · {supply}</span>
 {!board&&(phase==='short'||phase==='open')&&<em>异常</em>}
 </div>}
 </main>
 <aside inert={overlay}><strong>{sel<0?'整机视图':names[sel]}</strong><p>{sel<0?'拖动旋转 · 滚轮缩放 · 点击部件聚焦':sel===7?details[7]+(kit==="DSF"?"5=NC，6=VCC。":"5=VCC。"):details[sel]}</p>
 <div className="kit-info">LB-{kit} · {pkg} 插座 · 四站</div><button onClick={()=>focus(-1)}>↺ 恢复视角</button></aside>
 {board&&<Board chip={config.chip} site={site} net={manual} select={(id,n)=>{chooseSite(id);selectManual(n)}} close={()=>diagram(false)}/>}
 {test&&<Bench program={item=>drafts[config.chip+item]??template(item,config.chip)} edit={(item,value)=>setDrafts(d=>({...d,[config.chip+item]:value}))} back={()=>setOverlay(false)} examples={()=>setExamples(true)} editing={overlay&&!examples} visible={!overlay} showProgram={showProgram} site={site} chooseSite={chooseSite} route={route} config={config} change={change} signal={signal}/>} <footer inert={overlay} className={test||board?"testing":""}><nav>{names.map((name,i)=><button key={i} className={i===sel?'on':''} onClick={()=>focus(i)}>{name}</button>)}</nav>
 <div><button className="play" onClick={playPause}>{play?'Ⅱ 暂停':'▶ 播放'}</button><button onClick={()=>{scrub(0);focus(-1)}}>复位</button>装配<input aria-label="爆炸进度" type="range" value={f} onPointerDown={()=>{api.current?.play(false);toggle(false)}} onChange={e=>scrub(+e.target.value)}/>爆炸 <b>{f}%</b></div><div className="notice" role="note"><div><b>免责声明</b>　本模型参照爱德万（Advantest）公开的测试机图片制作。页面中的 Python 示例仅用于说明测试流程，并非实际 ATE 测试代码。</div></div></footer></>}
createRoot(document.getElementById('root')!).render(<App/>)


