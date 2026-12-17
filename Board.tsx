import {devices,type Device} from './simulation'
import {fixtures,type Net} from './model'
const nets:Net[]=['A','B','GND','Y','VCC']
const colors=['#66e5ff','#a6acff','#9fb4c4','#ffc574','#f48f8f']
export function Board({chip,site,net,select,close}:{chip:Device,site:number,net:Net,select:(site:number,net:Net)=>void,close:()=>void}){
 const id=site+1
 const {kit,pkg}=devices[chip],{sites,hx,hz}=fixtures[kit],six=kit==='DSF'
 return <div className="board" role="dialog" aria-label="负载板电路">
 <div className="line"><strong>LB · 四站负载板</strong><button onClick={close}>返回 3D</button></div>
 <div className="sites">{sites.map((_,i)=><button key={i} className={i===site?'on':''} onClick={()=>select(i,net)}>S{i+1}</button>)}</div>
 <div className="hint">{chip} · {pkg} · LB-{kit}{six?" · 5 脚 NC 悬空":""}</div>
 <svg viewBox="0 0 380 253" aria-label="单站原理图">
 <rect x="264" y="22" width="109" height="196" rx="6" fill="#1c3448"/>
 <text x="276" y="42">U{id} · {kit}</text><text x="6" y="16">仪器 / J{id}</text>
 {nets.map((n,i)=>{
 const y=[68,101,203,134,170][i],channel=[0,1,-1,2,-1][i]
 return <g key={n} fill={colors[i]} onClick={()=>select(site,n)} className="net">
 <rect x="0" y={y-14} width="371" height="28" fill={n===net?'#ffffff12':'transparent'}/>
 <text x="5" y={y+4}>{channel>=0?'PE '+(site*3+channel+1):i===4?'DPS '+id:'GND'}</text>
 <text x="62" y={y+4}>{id}.{i+1}</text>
 <path stroke={colors[i]} d={channel>=0?'M88 '+y+'h44v-5h34v10h-34v-5M166 '+y+'H265':'M88 '+y+'H265'}/>
 {channel>=0&&<text x="116" y={y-9} fontSize="10">R{id}{channel+1} · 0 Ω</text>}
 <text x="278" y={y+4}>{six&&n==="VCC"?6:i+1}　{n}</text>
 </g>})}
 {[131,218].map((x,i)=><g key={x}><path stroke="#a6dcf8" d={'M'+x+' 170v13m-9 0h18m-18 6h18m-9 0v14'}/>
 {[170,203].map(y=><circle key={y} cx={x} cy={y} r="2.6" fill="#d7eefa"/>)}
 <text x={x-36} y="235" fontSize="11">C{id}{i+1} {i?'1 µF':'100 nF'}</text></g>)}
 </svg>
 <div className="sites">{nets.map((n,i)=><button key={n} style={{color:colors[i]}} className={n===net?'on':''} onClick={()=>select(site,n)}>{n}</button>)}</div>
 <svg viewBox="-325 -286 650 572" aria-label="走线俯视图">
 <rect x="-306" y="-264" width="612" height="528" rx="15" fill="#083a32" stroke="#729e8c" strokeWidth="3"/>
 {sites.map(({x,z,s,nets:routes},j)=><g key={j}>
 <rect x={(x-hx)*100} y={(z-hz)*100} width={hx*200} height={hz*200} stroke="#89bda5" strokeDasharray="6 4" fill="#061e22"/>
 {six&&<circle cx={(x+s*.162)*100} cy={z*100} r="5" fill="#aeb6bf"/>}
 <text x={x*100-15} y={z*100-76*s} fontSize="28" fill="#fff">S{j+1}</text>
 {nets.map((n,i)=>{
 const p=routes[n],color=colors[i]
 return <g className="net" key={n} onClick={()=>select(j,n)} opacity={j===site&&net===n?1:.58}>
 <polyline fill="none" points={p.map(([a,b])=>a*100+','+b*100).join(' ')} stroke={color} strokeWidth={j===site&&net===n?8:4}/>
 {[p[0],p[p.length-1]].map(([a,b],k)=><circle key={k} cx={a*100} cy={b*100} r="8" fill={color}/>)}
 {i!==2&&i!==4&&<rect x={p[0][0]*100-6} y={z*100+s*92-10} width="12" height="20" fill="#19202c" stroke={color}/>}
 </g>})}
 {[.73,.944].map(a=><g key={a}>
 <path stroke="#f48f8f" strokeWidth="4" d={"M"+(x+s*.70)*100+" "+(z-s*.10)*100+"H"+(x+s*a)*100}/>
 <path stroke="#9fb4c4" strokeWidth="4" d={"M"+(x+s*a)*100+" "+(z-s*.34)*100+"v"+(-s*8)}/>
 <circle cx={(x+s*a)*100} cy={(z-s*.418)*100} r="4" fill="#9fb4c4"/>
 <rect x={(x+s*a)*100-7} y={(z-s*.22)*100-14} width="14" height="28" fill="#dbb38a"/></g>)}
 </g>)}</svg>
 <p>上图为选中站原理图，下图为正面走线。S3、S4 旋转 180°。点击网络可联动 3D。每站独立 DPS 和三路 PE，OS 时切换至 PMU。两颗去耦并联至公共地平面。信号串联 0 Ω 预留调阻。</p>
 <small>概念设计 · 未做阻抗、回流与制造规则验证</small>
 </div>
}
