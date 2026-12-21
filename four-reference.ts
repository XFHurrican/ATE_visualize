import {items,labels,template,type Item} from './test-items'

type Parameter=[name:string,type:string,meaning:string]
type Entry={signature:string,title:string,params:Parameter[],result:string,note:string,example:string}
const wait:Parameter=['wait_ms','数值 · ms','操作后的等待设置，0～10000。']
const samples:Parameter=['samples','整数 · 次','采样数 1～4096。']
const range:Parameter=['range_a','数值 · A','电流量程，0 < range_a ≤ 1.2。强制电流的绝对值和电流钳位幅值不能超过所选量程。']
const clamps:Parameter=['clamp_a','二元组 · A','(下限, 上限)，−1.2 ≤ 下限 ≤ 0 < 上限 ≤ 1.2。']
const on:Parameter=['on','布尔','True 接通，False 断开。']
const pins:Parameter=['pins','字符串','A、B、Y 单脚或逗号分隔的列表，例如 "A,B"。']
const vcc:Parameter=['pin','字符串','电源通道，固定为 "VCC"。']
const none='None。'
export const conventions=[
 '四站程序使用受限 Python 语法。签名中 * 前按位置传参，* 后必须写参数名，不要输入星号。除 print 外列出的参数都必填。',
 '测量快照按 result[站号]["引脚"] 读取，站号为 1～4。原始单位为 A、V、s 或无量纲分数。判限用完整快照，打印单值先索引。BySite 表示按站号读取的布尔结果。',
 '参数测试指 IIH、IIL、VOH、VOL、ICC、动态 ICC、tPD 和 AI。它们与 OS、Pattern 使用不同的可用接口。等待和采样数只校验范围，不产生真实延时或噪声。',
 '下面的示例是调用片段。变量和前置步骤见对应测试项的默认程序。越限记 FAIL，脚本错误停止当前项并标出行号。教学模型不连接硬件。'
]
const entries:Entry[]=[
 {signature:'ate.sites.active()',title:'取运行站号',params:[],
 result:'整数序列 (1, 2, 3, 4)。',note:'返回四个运行站。卡片中选中 S2 只切换观察站。四站模式下 FAIL 不会移除站点。',
 example:`# ICC 测流后
for site in ate.sites.active():
    print(site, icc[site]["VCC"] * 1e6, "uA")`},
 {signature:'print(*values)',title:'输出调试值',params:[['values','可变位置参数','零个或多个数字、字符串或布尔值。不能直接输出整张结果表或元组。']],
 result:none,note:'按站号循环时写入当前站日志，循环外广播。打开预览结果下的执行记录查看。OS 和 Pattern 每条最多显示 300 字符，参数测试 400 字符。',
 example:`# OS 在 FIMV 后、判定前
for site in ate.sites.active():
    print("Site", site, pin, v[site][pin], "V")`},
 {signature:'ate.relay.power(pin, *, on, wait_ms)',title:'切换电源继电器',params:[vcc,on,wait],
 result:none,note:'接通只建立路径，需再设压。断开前停止向量、归零 VCC。模板把释放步骤放在 finally 中。',
 example:`ate.relay.power("VCC", on=True, wait_ms=2)`},
 {signature:'ate.relay.pin(pins, *, on, wait_ms)',title:'切换信号继电器',params:[['pins','字符串','OS 每次仅一个 A、B 或 Y。参数测试也接受 "A,B,Y" 列表。'],on,wait],
 result:none,note:'测量前接通。参数测试断开前先停止向量并释放相应 PPMU，断开会清除数字驱动状态。',
 example:`# OS 单脚
ate.relay.pin("A", on=True, wait_ms=2)
# 参数测试可合并
ate.relay.pin("A,B,Y", on=True, wait_ms=2)`},
 {signature:'ate.dps.force_v(pin, *, force_v, range_a, clamp_a, wait_ms)',title:'DPS 恒压与限流',params:[vcc,['force_v','数值 · V','设定电压 0～5。0 用于归零。'],range,clamps,wait],
 result:none+'更新电源电压和电流上限。',note:'先接通电源。正钳位用于供电限流检查，负钳位只校验。量程与钳位均不同于产品合格窗口。',
 example:`ate.dps.force_v("VCC", force_v=3.3, range_a=0.1,
                clamp_a=(-0.05, 0.05), wait_ms=5)`},
 {signature:'ate.dps.measure_i(pin, *, range_a, samples, wait_ms)',title:'DPS 静态或动态测流',params:[vcc,range,samples,wait],
 result:'电流快照，单位 A。i[1]["VCC"] 为 S1 电流。',note:'正压供电、释放 PPMU。静态测量要求 A、B 已固定。动态 ICC 必须在 start 与 stop 之间采集，按循环翻转、负载和频率计算平均电流。供电限流或超量程会使判定失败。',
 example:`# 静态 ICC，S1 与门默认约 3.03 µA
i = ate.dps.measure_i("VCC", range_a=25e-6,
                      samples=128, wait_ms=2)
ate.limits.apply("ICC", i, unit="uA", low=0, high=10)`},
 {signature:'ate.wait_ms(duration)',title:'等待稳定',params:[['duration','数值 · ms','等待时间 0～10000，按位置传入。']],
 result:none,note:'记录独立等待步骤，不改变通道设置，也不阻塞网页。',example:'ate.wait_ms(2)'},
 {signature:'ate.digital.drive(pins, *, state)',title:'固定电平或高阻',params:[pins,['state','字符串','"high" 为高，"low" 为低，"hiz" 为高阻。']],
 result:none,note:'先停止向量。高低驱动仅限已上电、接通且未被 PPMU 占用的 A、B。Y 只允许高阻。高阻不等于断开继电器。',
 example:`# 与门产生高输出
ate.digital.drive("A,B", state="high")
ate.digital.drive("Y", state="hiz")`},
 {signature:'ate.ppmu.fvmi(pin, *, force_v, clamp_a, range_a, samples, wait_ms)',title:'输入漏电 · 强制电压测电流',params:[['pin','字符串','单个输入 "A" 或 "B"。'],['force_v','数值 · V','0～当前 VCC。IIH 一般取 VCC，IIL 取 0。'],clamps,range,samples,wait],
 result:'漏电流快照，单位 A。负值表示电流流出器件。',note:'接通信号，待测脚置高阻，另一输入固定。测后释放 PPMU 再换脚。钳位会将读数限制在边界并标记失败。',
 example:`ate.digital.drive("B", state="low")
ate.digital.drive("A", state="hiz")
i = ate.ppmu.fvmi("A", force_v=3.3,
                  clamp_a=(-20e-6, 20e-6),
                  range_a=50e-6, samples=32, wait_ms=4)
ate.ppmu.release("A")`},
 {signature:'ate.ppmu.fimv(pin, *, force_a, clamp_v, range_a, samples, wait_ms)',title:'强制电流测电压',params:[['pin','字符串','OS 可选单脚 A、B、Y。参数测试只测输出 "Y"。'],['force_a','数值 · A','OS 为 −0.001～0。带载测量为 ±range_a 内，负值吸电流，正值注入电流。'],['clamp_v','二元组 · V','OS 为 −10 ≤ 下限 < 0 ≤ 上限 ≤ 10。带载为 −10 ≤ 下限 ≤ 0 < 上限 ≤ 10。'],range,samples,wait],
 result:'电压快照，单位 V。v[1]["Y"] 为 S1 输出电压。',note:'OS 先接通单脚，每次读数必须先按同一引脚判限再测下一脚。带载测试需正压供电、固定 A/B、Y 高阻，测后释放 PPMU。带载钳位记失败，OS 对钳位后的读数进行窗口判定。',
 example:`# OS，已接通 A
v = ate.ppmu.fimv("A", force_a=-100e-6,
                  clamp_v=(-1.5, 1.5),
                  range_a=500e-6, samples=4, wait_ms=4)
ate.limits.apply("A", v, unit="V", low=-0.9, high=-0.2)

# VOH，已驱动高输出
v = ate.ppmu.fimv("Y", force_a=-4e-3,
                  clamp_v=(-0.3, 3.6),
                  range_a=0.01, samples=32, wait_ms=2)
ate.ppmu.release("Y")`},
 {signature:'ate.ppmu.release(pins)',title:'释放 PPMU',params:[pins],result:none,note:'终止指定引脚的模拟强制，保留测量快照与继电器连接。重复释放允许。OS 用单脚 relay.pin 断开。',
 example:'ate.ppmu.release("A,B,Y")'},
 {signature:'ate.digital.run(vectors, *, low_v, high_v)',title:'Pattern 功能测试与逐位判定',params:[['vectors','字符串元组','每个元素为 AB 两位二进制字符串。每轮累计 1～32 个向量，单项可用 ("01",)。'],['low_v','数值 · V','逻辑低的合格上限，0～3.3。'],['high_v','数值 · V','逻辑高的合格下限，0～3.3，严格大于 low_v。']],
 result:'BySite。每站本次全部向量都合格才返回 True。',note:'按芯片真值表计算 Y，预期低时测值 ≤ low_v，预期高时测值 ≥ high_v。自带判定，无需 limits.apply。与参数测试中的循环 start 不同。',
 example:`ok = ate.digital.run(("00", "01", "10", "11"),
                     low_v=0.8, high_v=2.3)
print("S1", ok[1])`},
 {signature:'ate.digital.timing(*, rate_mhz, load_pf)',title:'配置时序与负载',params:[['rate_mhz','数值 · MHz','向量速率 0.01～100。周期为 1000 / rate_mhz ns。'],['load_pf','数值 · pF','等效输出负载电容 0～200。']],
 result:none,note:'仅可在向量停止时配置。负载影响动态电流与传播延迟，速率影响动态电流和计数窗口。',example:'ate.digital.timing(rate_mhz=10, load_pf=15)'},
 {signature:'ate.digital.start(vectors)',title:'开始循环向量',params:[['vectors','字符串元组','2～32 个 AB 输入，元素取 "00"、"01"、"10" 或 "11"。末项到首项也算一次转换。']],
 result:none+'保持循环状态，直至 stop。',note:'先设时序、正压供电、接通 A/B/Y，释放 PPMU，取消固定驱动。对与门固定 B=1，A 翻转可触发 Y 翻转。',
 example:`ate.digital.timing(rate_mhz=10, load_pf=15)
ate.digital.start(("01", "11"))`},
 {signature:'ate.digital.stop()',title:'停止循环向量',params:[],result:none,note:'清空循环序列，保留时序和测量快照。允许重复调用，常放在 finally 内。',example:'ate.digital.stop()'},
 {signature:'ate.counter.delay(start_pin, stop_pin, *, start_edge, stop_edge, threshold_v, samples, wait_ms)',title:'测量 A 到 Y 的传播延迟',params:[['start_pin','字符串','固定为输入 "A"。'],['stop_pin','字符串','固定为输出 "Y"。'],['start_edge','字符串','A 触发沿，"rise" 上升或 "fall" 下降。'],['stop_edge','字符串','Y 响应沿，"rise" 对应 tPLH，"fall" 对应 tPHL。'],['threshold_v','数值 · V','触发电压，严格位于 0 与当前 VCC 之间。'],samples,wait],
 result:'延迟快照，单位 s，按 Y 索引。判限用 ns 时由接口换算。',note:'需要正在循环的向量中存在 B 不变且指定 A、Y 边沿同时匹配的转换。反相门要调整触发方向。找不到边沿或延迟达到向量周期时报错。',
 example:`# 与门循环 ("01", "11")，S1 默认 3.455 ns
t = ate.counter.delay("A", "Y", start_edge="rise",
                      stop_edge="rise", threshold_v=1.65,
                      samples=64, wait_ms=2)
ate.limits.apply("tPLH", t, unit="ns", low=0, high=6)`},
 {signature:'ate.analysis.nearest_neighbor(icc, voltage, delay, *, scales)',title:'最近邻异常评分',params:[['icc','电流快照 · A','本轮的 VCC 静态电流，不能用动态电流。'],['voltage','电压快照 · V','本轮 Y 带载输出电压，模板使用 VOH。'],['delay','时间快照 · s','本轮 A → Y 延迟，模板使用 tPLH。'],['scales','三元组 · A、V、s','依次指定三个严格为正的缩放量，用于将特征差异无量纲化。']],
 result:'无量纲分数快照，按 Y 索引。score[4]["Y"] 为 S4 分数。',note:'将各项差值除以对应的缩放量，计算本站与其他三站的欧氏距离，取最小值。输入钳位或超量程时报错。只能检测相对离群，无法发现四站一致的偏移。',
 example:`score = ate.analysis.nearest_neighbor(
    icc, voltage, t_plh, scales=(0.2e-6, 0.02, 0.1e-9))
ate.limits.apply("AI_distance", score,
                 unit="score", low=0, high=1)`},
 {signature:'ate.limits.apply(name, result, *, unit, low, high)',title:'换算单位并逐站判限',params:[['name','字符串','OS 传实测引脚名。参数测试传 1～100 字符的判定名称。'],['result','测量快照','须为当前执行产生且与测试项匹配的完整结果。不能传单站数字。'],['unit','字符串','电流用 "A"、"uA" 或 "mA"；电压 "V"；延迟 "s" 或 "ns"；异常分数 "score"。'],['low','数值 · 同 unit','含边界的下限。OS 范围 −10～10 V。'],['high','数值 · 同 unit','含边界的上限，须 ≥ low。OS 范围 −10～10 V。']],
 result:'BySite，例如 ok[2] 是 S2 此次判定的布尔结果。',note:'每项最多判定 24 次，本站所有判定都通过才记 PASS。参数测试中钳位或超量程即失败。OS 必须提交最近一次同脚测量。Pattern 使用 digital.run 自带判定。',
 example:`# icc 原始单位为 A，此处限值为 µA
ok = ate.limits.apply("ICC_static", icc,
                      unit="uA", low=0, high=10)
for site in ate.sites.active():
    print(site, ok[site])`}
]
export const reference=entries.map(entry=>{
 const name=entry.signature.split('(')[0]
 const used=items.filter(item=>template(item,'SN74LVC1G08').includes(name+'('))
 return {...entry,name,used,scope:used.length?used.map(i=>labels[i]).join(' · '):'全部测试项 · 可选调试调用'}
})
export function related(item:Item,code:string){
 const defaults=template(item,'SN74LVC1G08')
 return reference.filter(e=>code.includes(e.name+'(')||defaults.includes(e.name+'('))
}
