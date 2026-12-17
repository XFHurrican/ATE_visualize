# ATE_visualize · ATE 通道透视

用支持 WebGL 2 的桌面浏览器打开 dist/index.html。手机可在网页服务器上访问，底部部件栏支持横向滑动。初始分离度为 82%，复位回到装配态。通道追踪采用透视高亮，虚线表示分离间隙。聚焦 PE、同轴或 Pogo 时隐藏机壳和卡笼，恢复视角可回到整机。

开发使用 Node 22、npm ci、npm run dev。npm run build 执行 TypeScript 检查和 Vite 单文件打包。npm test 用本机 Edge 打开离线产物并更新截图。

- build_ate.py 在 Blender 5.3 生成 ATE.blend、ate.glb 和 sites.json。model.ts 加载七组静态模型并生成 12 根可变形同轴线。
- scene.ts 控制相机、拾取、爆炸位移和单通道显示
- main.tsx、Bench.tsx 和 style.css 提供三维视图、测试控制和逐行回看，simulation.ts 定义器件和电流模型

参考 [WO2022111820A1 图 1 及说明](https://patents.google.com/patent/WO2022111820A1/en)。尺寸、阵列数量和通道位置为演示设定。未进行机械干涉、线缆定长、阻抗和时序仿真。测试采用预置向量，可选第 5 个向量输出翻转。

## 芯片测试

点击右上角「芯片测试」，选择型号、测试模式和故障条件，运行后点击任一已采样行回看。窄屏下可上下滑动测试面板。改变条件会清空当前结果。四个站点共用型号、速率、负载和测试时钟。点击站卡切换观察对象，故障只对选中站配置，改变模式会重置所有故障。OS 按 A、B、Y 追踪，Pattern 展示 Y。仿真为示意偏差，按站号从 S1 起正常 OS 电压每站递减 2 mV，Pattern 电流每站增加 S1 基准的 1%，输出电压每站增加 1 mV。

- OS 依次检查 A、B、Y，模拟 VCC 为 0 V 时强制 −100 µA。开路模型在 −1.5 V 限压，短路模型在 −8 mV。正常读数与 −0.90 至 −0.20 V 窗口均为教学假设，不作为量产限值。
- Pattern 固定 VCC 为 3.3 V。逻辑与 10 MHz 下典型 Cpd 参考 TI [SN74LVC1G08](https://www.ti.com/lit/ds/symlink/sn74lvc1g08.pdf) 和 [SN74LVC1G32](https://www.ti.com/lit/ds/symlink/sn74lvc1g32.pdf)，分别为 26 和 21 pF。其他频率沿用该值。序列起始 Y 为低。估计每周期平均 ICC = 3 µA + 3.3 V × 向量速率 × 等效电容。翻转时取 Cpd/2，上升时另加输出负载，未翻转时取 0。忽略内部未传到输出的切换、电源网络及瞬态尖峰。高低电平 3.29 和 0.01 V 是示例值。
- 桌面回归覆盖两种逻辑、暂停继续、正常与故障、修改速率和负载。截图见 [OS](os.png)、[Pattern](pattern.png) 和 [手机布局](bench-mobile.png)。

## 验证记录

Edge 无头浏览器，桌面 1366×850，手机视口 390×844。verify.mjs 读取选中通道的三组端点差和 PE 端线缆误差，容差 1e-6，单位为场景单位。三个位置的横向偏差及线缆起点误差均为零。下表为纵向间隙。

|分离度|探针至板底|板顶至插座|插座至焊球|
|---|---:|---:|---:|
|0%|0|0|0|
|50%|0.590|0.535|0.530|
|100%|1.18|1.07|1.06|

## 四站负载板

打开「LB 电路」查看单站原理图和整板正面布线。S1 右前、S2 左前、S3 左后、S4 右后。后排两站旋转 180°。YZP 示意球位使用 TI 数据手册的 1 A、2 B、3 GND、4 Y、5 VCC 定义，封装尺寸作了放大。用户可通过站号与网络按钮选择三维追踪对象。

|站|A / B / Y|电源|串联预留|旁路电容|
|---|---|---|---|---|
|S1|PE1–3|DPS1|R11–13|C11、C12|
|S2|PE4–6|DPS2|R21–23|C21、C22|
|S3|PE7–9|DPS3|R31–33|C31、C32|
|S4|PE10–12|DPS4|R41–43|C41、C42|

- 每条数字通道经同轴、Pogo、板底接触盘、过孔和 0 Ω 跳线到 Socket。负载板设计假设 PE 支持切换至 PMU。电源及公共地从 Pogo 接入，未建模 DPS 仪器及其线束。
- 设计假设 L1 走线与器件、L2 连续参考地、L3 预留分站电源铜、L4 对接盘。每站 VCC 就近并联 100 nF 和 1 µF 到地，周边地针与过孔接参考地。界面绘制主要网络和旁路支路，内部铜层未实体化。模型没有执行 PCB DRC、阻抗控制、电源完整性或机械干涉验证，不能作为投产设计。
- 在本机项目根目录运行 `D:\blender\blender.exe -b --factory-startup --python-exit-code 1 -P build_ate.py` 可重建模型，覆盖 .blend、.glb 与站点数据。手工编辑前保存副本。随后运行 npm run build 和 npm test。
- [整机](blender-view.png) · [电路](board.png) · [四站 OS](os.png) · [Pattern](pattern.png) · [移动端](bench-mobile.png)。旧版 overview、position、pe、mobile、wave 截图仅作历史参考。

