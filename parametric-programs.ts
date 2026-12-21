import {devices,type Device} from './simulation'

export const descriptions={
 IIH:'依次对 A、B 强制高电平，另一输入保持低电平。FVMI 返回 A，按 µA 判定每个输入。',
 IIL:'依次对 A、B 强制低电平，另一输入保持低电平。负电流表示从被测器件流出。',
 VOH:'按当前逻辑门的真值表驱动 A、B，使 Y 输出高。PPMU 从 Y 吸取电流，测负载下的输出电压。',
 VOL:'按当前逻辑门的真值表驱动 A、B，使 Y 输出低。PPMU 向 Y 注入电流，测负载下的输出电压。',
 ICC:'固定 A、B，Y 不加载。DPS 读取静态电流，返回 A，判定时换算为 µA。',
 DICC:'循环施加 AB 向量，在运行期间测 VCC 电流。频率、负载和输出翻转次数共同影响周期平均值。',
 TPD:'固定 B，翻转 A。分别测量 Y 上升和下降沿在阈值处的延迟，返回秒，按 ns 判定。',
 AI:'重新测量四站的静态电流、高电平和传播延迟。按 scales 缩放后，取到其他站的最小欧氏距离作为异常分数。分数越大，本站偏离越明显。'
}
export type Parametric=keyof typeof descriptions

// The emitted text is also the executable program. No item-specific shortcuts in the dispatcher.
const setup=`# 接通电源和信号通道，从 0 V 上电
vcc = 3.3
ate.relay.power("VCC", on=True, wait_ms=2)`
const powerUp=`ate.dps.force_v("VCC", force_v=0, range_a=0.1,
                clamp_a=(-0.05, 0.05), wait_ms=2)
ate.relay.pin("A,B,Y", on=True, wait_ms=2)
ate.dps.force_v("VCC", force_v=vcc, range_a=0.1,
                clamp_a=(-0.05, 0.05), wait_ms=5)
ate.digital.drive("Y", state="hiz")`

const teardown=`finally:
    # 停止向量，释放 PMU 和引脚，归零后断开
    ate.digital.stop()
    ate.ppmu.release("A,B,Y")
    ate.digital.drive("A,B,Y", state="hiz")
    ate.dps.force_v("VCC", force_v=0, range_a=0.1,
                    clamp_a=(-0.05, 0.05), wait_ms=2)
    ate.relay.pin("A,B,Y", on=False, wait_ms=2)
    ate.relay.power("VCC", on=False, wait_ms=2)`

function leakage(high:boolean){
 return `# 另一输入保持低，待测脚切到高阻后由 PPMU 接管
for pin, other in (("A", "B"), ("B", "A")):
    ate.digital.drive(other, state="low")
    ate.digital.drive(pin, state="hiz")
    current = ate.ppmu.fvmi(pin, force_v=${high?'vcc':'0'},
                            range_a=50e-6,
                            clamp_a=(-20e-6, 20e-6),
                            samples=32, wait_ms=4)
    ate.limits.apply("${high?'IIH':'IIL'}_" + pin, current,
                     unit="uA", low=-1, high=1)
    ate.ppmu.release(pin)`
}

function drive(ab:string){
 return `ate.digital.drive("A", state="${ab[0]==='1'?'high':'low'}")
ate.digital.drive("B", state="${ab[1]==='1'?'high':'low'}")
ate.wait_ms(2)`
}

function loadOutput(high:boolean){
 return `# Y 脚强制负载电流，回读电压
voltage = ate.ppmu.fimv("Y", force_a=${high?'-':''}4e-3,
                        clamp_v=(-0.3, 3.6),
                        range_a=0.01, samples=32, wait_ms=2)
ate.ppmu.release("Y")`
}

const staticCurrent=`# 数字输入稳定后测电源电流
icc = ate.dps.measure_i("VCC", range_a=25e-6,
                        samples=128, wait_ms=2)`

const dynamicCurrent=`# 按顺序循环施加 AB 向量
ate.digital.drive("A,B", state="hiz")
vectors = ("00", "01", "11", "10",
           "00", "11", "01", "11")
ate.digital.timing(rate_mhz=10, load_pf=15)
ate.digital.start(vectors)
ate.wait_ms(2)

# 在向量运行期间采集电流
current = ate.dps.measure_i("VCC", range_a=0.025,
                            samples=128, wait_ms=2)
ate.digital.stop()
ate.limits.apply("ICC_dynamic", current,
                 unit="mA", low=0, high=2)`

export function parametricProgram(item:Parametric,chip:Device){
 const {logic}=devices[chip]
 // Pick a non-controlling B, so A can trigger both edges on every gate.
 const b=logic(0,0)!==logic(1,0)?0:1
 const inverted=logic(0,b)===1
 const high=(inverted?'0':'1')+b
 const low=(inverted?'1':'0')+b
 const timing=`# B 固定为 ${b}，重复翻转 A，使 Y 先上升再下降
ate.digital.drive("A,B", state="hiz")
ate.digital.timing(rate_mhz=10, load_pf=15)
ate.digital.start(("${low}", "${high}"))`
 function delay(rise:boolean){
  return `${rise?'t_plh':'t_phl'} = ate.counter.delay("A", "Y",
                          start_edge="${rise!==inverted?'rise':'fall'}",
                          stop_edge="${rise?'rise':'fall'}",
                          threshold_v=1.65,
                          samples=64, wait_ms=2)`
 }
 function body(){
  switch(item){
   case 'IIH':case 'IIL':return leakage(item==='IIH')
   case 'VOH':case 'VOL':{
    const up=item==='VOH'
    return `# AB = ${up?high:low}，期望 Y = ${up?1:0}
${drive(up?high:low)}
${loadOutput(up)}
ate.limits.apply("${item}", voltage, unit="V",
                 ${up?'low=2.3, high=3.3':'low=0, high=0.8'})`
   }
   case 'ICC':return `${drive('00')}
${staticCurrent}
ate.limits.apply("ICC_static", icc,
                 unit="uA", low=0, high=10)`
   case 'DICC':return dynamicCurrent
   case 'TPD':return `${timing}
${delay(true)}
${delay(false)}
ate.digital.stop()
ate.limits.apply("tPLH", t_plh, unit="ns", low=0, high=6)
ate.limits.apply("tPHL", t_phl, unit="ns", low=0, high=6)`
   case 'AI':return `# 先在空载下测 ICC，再加载测 VOH
${drive(high)}
${staticCurrent}

${loadOutput(true)}

${timing}
${delay(true)}
ate.digital.stop()

# 特征缩放量的单位依次为 A、V、s
score = ate.analysis.nearest_neighbor(
    icc, voltage, t_plh,
    scales=(0.2e-6, 0.02, 0.1e-9))
ate.limits.apply("AI_distance", score,
                 unit="score", low=0, high=1)`
  }
 }
 return setup+'\ntry:\n'+(powerUp+'\n\n'+body()).split('\n').map(s=>s?'    '+s:'').join('\n')+'\n'+teardown
}
