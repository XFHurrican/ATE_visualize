export const devices = {
  SN74LVC1G08: { name: '与门', kit:'YZP', pkg:'DSBGA-5', cpd: 26, logic: (a:number,b:number)=>a & b },
  SN74LVC1G32: { name: '或门', kit:'DBV', pkg:'SOT-23-5', cpd: 21, logic: (a:number,b:number)=>a | b },
  SN74LVC1G86: { name:'异或门', kit:'DCK', pkg:'SC70-5', cpd:22, logic:(a:number,b:number)=>a ^ b },
  SN74LVC1G00: { name:'与非门', kit:'DSF', pkg:'X2SON-6', cpd:23, logic:(a:number,b:number)=>1-(a & b) },
  SN74LVC1G02: { name:'或非门', kit:'DRL', pkg:'SOT-5X3', cpd:23, logic:(a:number,b:number)=>1-(a | b) }
} as const
export type Device = keyof typeof devices
export type Mode = 'OS' | 'Pattern'
export interface Config {
  chip: Device
  mode: Mode
  rate: number
  load: number
  fault: string
}
export const initial:Config={chip:'SN74LVC1G08',mode:'OS',rate:10,load:15,fault:'正常'}
export const sequence=['00','01','11','10','00','11','01','11']

// Voltages in V, currents in mA. Open circuit reaches the PMU clamp.
export function continuity(fault:string) {
  return ['A','B','Y'].map((pin,i)=>{
    const injected=i===1?fault:'正常'
    const voltage=injected==='开路'?-1.5:injected==='短路'?-.008:[-.621,-.614,-.638][i]
    const current=injected==='开路'?0:-.1
    return {pin,voltage,current,result:voltage<-.9?'开路':voltage>-.2?'短路':'PASS'}
  })
}

export function pattern({chip,rate,load,fault}:Config,previous=0,inputs=sequence,offset=0) {
  const device=devices[chip]

  return inputs.map((ab,i)=>{
    const expected=device.logic(+ab[0],+ab[1])
    const y=fault==='响应翻转' && offset+i===4 ? 1-expected : expected
    // Allocate half of internal switching energy to each edge.
    // Load charge comes from VCC only on a rising output.
    const cap=previous===y?0:device.cpd/2+(y?load:0)
    const current=.003+cap*3.3*rate/1000
    previous=y
    const voltage=y?3.29:.01
    const pass=expected?voltage>=2.3:voltage<=.8
    return {ab,expected,y,voltage,current,result:pass?'PASS':'FAIL'}
  })
}

