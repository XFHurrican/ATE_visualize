import {executeChip,templates} from './chip-program'
import {parametricProgram,descriptions} from './parametric-programs'
import {runParametric} from './parametric'
import {devices,type Config} from './simulation'
import type {Net} from './model'

export const labels={
 OS:'OS 开短路',Pattern:'Pattern 功能',IIH:'IIH 高电平漏电',IIL:'IIL 低电平漏电',
 VOH:'VOH 输出高电平',VOL:'VOL 输出低电平',ICC:'ICC 静态电流',
 DICC:'ICC 动态电流',TPD:'tPD 传播延迟',AI:'AI 异常检测'
}
export type Item=keyof typeof labels
export const items=Object.keys(labels) as Item[]
export function description(item:Item){
 if(item==='OS')return '可修改测量顺序、电流与判限。force_a 为 −1 mA 至 0 A，clamp_v 限制端电压。samples 和 wait_ms 只校验参数。'
 if(item==='Pattern')return '每个字符串指定 A、B，支持 1～32 个向量。芯片逻辑决定期望 Y。低、高电平阈值用 V，默认 10 MHz、15 pF。'
 return descriptions[item]+' 量程与钳位参与检查，等待和采样参数仅作校验。'
}
export function template(item:Item,chip:Config['chip']){
 const device=devices[chip]
 const truth=['00','01','10','11'].map(ab=>device.logic(+ab[0],+ab[1])).join('')
 const header='# '+chip+' · '+device.name+' · '+device.pkg+'\n'
 const logic=item==='Pattern'?'# AB = 00 01 10 11，期望 Y = '+truth+'\n':''
 return header+logic+(item==='OS'||item==='Pattern'?templates[item]:parametricProgram(item,chip))
}
export type Reading={net:Net,value:string,pass:boolean,detail:string,fault?:string}
export type Outcome={rows:Reading[][],error:string,logs:string[][]}
const station=[0,1,2,3]
export function evaluate(item:Item,code:string,config:Config):Outcome{

 if(item==='OS'||item==='Pattern'){
  const out=executeChip(code,{...config,mode:item},station.map(()=>'正常'))
  const rows=out.runs.map(r=>item==='OS'?r.pins.map(p=>({
   net:p.pin as Net,value:p.voltage.toFixed(3)+' V',pass:p.result==='PASS',fault:p.result,
   detail:p.pin+'  '+Number((p.current*1000).toFixed(3))+' µA  '+p.voltage.toFixed(3)+' V  '+p.result
  })):r.vectors.map(v=>({
   net:'Y' as Net,value:v.current.toFixed(3)+' mA',pass:v.result==='PASS',
   detail:v.ab+' → '+v.y+'  '+v.current.toFixed(3)+' mA  '+v.voltage.toFixed(3)+' V  '+v.result
  })))
  return {rows,error:out.error,logs:out.runs.map(r=>r.log)}
 }
 return runParametric(item,code,config)
}

