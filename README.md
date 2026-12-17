# ATE Visualize · 四站芯片终测模拟器

在浏览器里拆开一台自动测试设备（ATE），沿着数字信号和供电线路找到被测芯片（DUT），再让四个站点同时跑测试。你可以给其中一站注入故障，对照其他三站的波形和读数，观察开路、逻辑错误和供电不足分别会发生什么。

**[🚀 在线体验](https://xfhurrican.github.io/ATE_visualize/dist/)** · **[下载离线网页](https://raw.githubusercontent.com/XFHurrican/ATE_visualize/main/dist/index.html)** · [Blender 源模型](ATE.blend) · [负载板电路图](board.png) · [手机界面](dps-mobile.png)

![整机爆炸视图，青色表示 PE 数字通道，橙色表示 DPS 供电通道](blender-view.png)

> **免责声明**　本模型参照爱德万（Advantest）公开的测试机图片制作，结构、尺寸及通道配置为教学示意。页面中的 Python 风格示例仅用于说明测试流程，并非实际 ATE 测试代码。电压、电流与判定结果均为仿真值，不能用作量产测试限值。

[整机完全展开](studio-full.png) · [PE 仪器卡近景](studio-pe.png) · [手机触屏布局](studio-touch.png)

模型采用透视相机、棚拍环境反射、动态投影和屏幕空间环境光遮蔽。设备标牌与 PCB 丝印为演示标识，由网页渲染时添加。点击「通道追踪」可隐藏高亮，单独观察机械结构和板卡。

## 快速体验

点击 [在线体验](https://xfhurrican.github.io/ATE_visualize/dist/) 即可进入模拟器。首次加载需下载约 11 MB。离线使用时，下载 [dist/index.html](dist/index.html)，用支持 WebGL 2 的浏览器打开本地文件即可。模型和脚本都已内嵌，无需安装 Node.js、Python 或 Blender。如果浏览器直接显示源码，请将文件另存为 `index.html` 后打开。

1. **看装配。** 点击底部「复位」合拢整机，再拖动滑块逐层分离。拖动模型旋转，滚轮缩放，点击部件聚焦。「恢复视角」回到整机，保留当前分离度。
2. **找通路。** 开启「通道追踪」，在图例中切换 PE 的 A、B、Y。打开「LB 电路」选择站点和网络，观察两条线路如何到达同一颗芯片。虚线表示爆炸视图拉开的接触面间隙。
3. **制造单站故障。** 打开「芯片测试」→「OS 开短路」，选中 S2，选择「B 脚开路」，点击「四站运行」。预期只有 S2 报 FAIL。点击 S2 和其他站的 B 脚数据行，对比电压与电流。
4. **排查上电问题。** 打开「DPS 调试」，选择「S2 限流」，点击「单步」逐行执行。第二次 `measure()` 后比较四站读数。若已执行到下电，可点击读数记录回看。

## 更换四站测试套件

在页面顶部选择「测试套件」，四站的负载板、插座、芯片一同更换。机头、Pogo 对接面和仪器通道保持不变。也可以在芯片测试或 DPS 调试面板切换型号。更换型号会重置测试进度和采样结果，保留当前站点、爆炸位置和相机视角。

| 芯片与资料 | 功能 | 负载板 / 插座 | 3.3 V 下模型 Cpd |
| --- | --- | --- | --- |
| [SN74LVC1G08](https://www.ti.com/lit/ds/symlink/sn74lvc1g08.pdf) | 与 | LB-YZP · DSBGA-5 | 26 pF |
| [SN74LVC1G32](https://www.ti.com/lit/ds/symlink/sn74lvc1g32.pdf) | 或 | LB-DBV · SOT-23-5 | 21 pF |
| [SN74LVC1G86](https://www.ti.com/lit/ds/symlink/sn74lvc1g86.pdf) | 异或 | LB-DCK · SC70-5 | 22 pF |
| [SN74LVC1G00](https://www.ti.com/lit/ds/symlink/sn74lvc1g00.pdf) | 与非 | LB-DSF · X2SON-6 | 23 pF |
| [SN74LVC1G02](https://www.ti.com/lit/ds/symlink/sn74lvc1g02.pdf) | 或非 | LB-DRL · SOT-5X3 | 23 pF |

试着切换 [SOT-23 引脚套件](kit-dbv.png) 和 [X2SON 底部焊盘套件](kit-dsf.png)，打开 LB 电路查看 VCC 的连接变化。五脚套件用 5 脚供电，六脚 DSF 的 5 脚为 NC，不接仪器，6 脚供电。套件为演示选型，几何按可视化需要放大，四站共用同一器件型号。

## 读懂双通路

| 颜色 | 通路 | 在模型中追踪什么 |
| --- | --- | --- |
| 青色 | PE · 数字引脚电子学 | PE 卡 → 同轴线 → Pogo 探针 → 负载板（LB）→ 插座 → DUT。A、B 为输入，Y 为输出 |
| 橙色 | DPS · 器件电源 | DPS 板 → 电源线对 → Pogo 探针 → LB → 插座 → DUT。可在「LB 电路」中切换 VCC 或 GND |

每次高亮选中站点的一条 PE 网络和一条电源网络。OS 测试时 PE 按 A、B、Y 自动切换，Pattern 测试时追踪 Y。在 DPS 调试中，PE 路径保持可见，执行向量时显示信号流动。

![负载板单站原理图、四站布线与三维通路](board.png)

### 四站负载板

各站使用独立的三路 PE 和一路 DPS，共用参考地。以初始视角为准，后排两站旋转了 180°。五球 YZP 封装按 1=A、2=B、3=GND、4=Y、5=VCC 示意。

| 站点 | 位置 | A / B / Y | 电源 | 串联预留 | 去耦电容 |
| --- | --- | --- | --- | --- | --- |
| S1 | 右前 | PE1–3 | DPS1 | R11–13 | C11、C12 |
| S2 | 左前 | PE4–6 | DPS2 | R21–23 | C21、C22 |
| S3 | 左后 | PE7–9 | DPS3 | R31–33 | C31、C32 |
| S4 | 右后 | PE10–12 | DPS4 | R41–43 | C41、C42 |

信号线上预留 0 Ω 跳线，每站 VCC 旁放置 100 nF 和 1 µF 两颗并联去耦电容。设计假设 L1 放置器件与走线、L2 为连续参考地、L3 预留分站电源铜、L4 放置对接盘。三维图展示主要走线和元件，省略内部铜层。

## 芯片测试

四站共用芯片型号、速率、负载和测试时钟，故障按站设置。切换站点可以对照同一时刻的读数。修改条件会清空采样结果，切换模式会重置各站故障。

| 模式 | 可调条件 | 观察重点 |
| --- | --- | --- |
| [OS 开短路](os.png) | 正常、B 脚开路、B 脚短路 | VCC 为 0 V，参数测量单元（PMU）逐脚强制 −100 µA，读取引脚电压 |
| [Pattern 功能](pattern.png) | 向量速率、输出负载、第 5 个向量响应翻转 | 对照 A、B、期望 Y、采样 Y、输出电压和周期平均 ICC |

可选 [TI SN74LVC1G08 与门](https://www.ti.com/lit/ds/symlink/sn74lvc1g08.pdf) 和 [TI SN74LVC1G32 或门](https://www.ti.com/lit/ds/symlink/sn74lvc1g32.pdf)。五种器件使用相同的八组输入，便于直接比较。比如第 2 组输入为 01，与门输出 0，或门输出 1。

```text
向量编号    1   2   3   4   5   6   7   8
输入 AB    00  01  11  10  00  11  01  11
与门 Y      0   0   1   0   0   1   0   1
或门 Y      0   1   1   1   0   1   1   1
异或 Y      0   1   0   1   0   0   1   0
与非 Y      1   1   0   1   1   0   1   0
或非 Y      1   0   0   0   1   0   0   0
```

## DPS 调试

![DPS 调试控制台显示四站读数、供电波形、向量压降和脚本](dps-console.png)

下面的脚本把 S2 限流设为 1 mA，其他站保持 12 mA。运行后，S2 在规定时间内未达到目标电压的 95%，会跳过本轮 Pattern。删除第二行再运行，可以对比正常上电过程。

```python
dps.configure(3.3, 12)  # 目标电压 V，默认限流 mA
dps.limit(2, 1)         # 单独设置 S2 的限流值
dps.on(1)               # 用 1 ms 线性上电
wait_us(100)            # 等待 100 µs
measure()               # 记录上电后的四站读数
pattern.run(10, 15)     # 向量速率 10 MHz，输出负载 15 pF
measure()               # 记录最后一个向量的读数
dps.off()               # 理想下电
```

**怎么看电流？** VCC 是 DUT 引脚处的电压，DPS 是采样时刻电源端的输出电流，ICC 是芯片的周期平均负载电流。上电时电源还要给去耦电容充电，因此 DPS 读数可能明显高于 ICC。运行向量时，电容也会短时向芯片供电。

- **CV** 表示恒压，**CC** 表示限流。点击站点行切换曲线，点击压降柱定位到某个向量。[查看 S2 欠压示例](dps-limit.png)
- 波形横轴按采样点等距排列。上电与向量执行的时间尺度不同，实际模拟时间见图上方的 µs 读数。
- 控制台只解释示例中的七种调用和 `#` 注释，不执行任意 Python 或发送硬件命令。`measure()` 记录当前帧，不推进时间。编辑脚本会重置进度，关闭调试面板后脚本不会保留。

<details>
<summary>仿真参数、假设与限制</summary>

- **OS** 采用 −0.90 至 −0.20 V 的示例合格窗口。开路时钳位在 −1.5 V，短路时约 −8 mV。正常读数按站号每站递减 2 mV。
- **Pattern** 常规测试固定为 3.3 V。模型用 3 µA 静态电流加上电容切换电流估算 ICC。输出每次翻转计入 Cpd/2，上升沿另加输出负载。与门、或门分别采用 26 pF、21 pF 的典型 Cpd，其他速率沿用 10 MHz 下的值。各站 ICC 按 S1 基准每站增加 1%，输出电压每站增加 1 mV。
- **DPS** 四路独立 RC 模型从 1.1 µF 和 0.32 Ω 起，每站电容增加基准的 1.2%，回路电阻增加 0.065 Ω。上电分 16 段计算，稳压及向量阶段按分段恒流负载求解。未模拟稳压环带宽、引线电感、公共地耦合和真实器件的瞬态尖峰。
- **机械与电路** 连接层级参考 [WO2022111820A1 图 1 及说明](https://patents.google.com/patent/WO2022111820A1/en)。未验证机械干涉、线缆定长、PCB 制造规则、阻抗或电源完整性。模型和布线仅供演示。

</details>

## 本地开发

项目使用 React、TypeScript、Three.js 和 Vite。以下流程使用 Node.js 22 和 npm。

```bash
git clone https://github.com/XFHurrican/ATE_visualize.git
cd ATE_visualize
npm ci
npm run dev
```

打开终端打印的本地地址。发布单文件网页或运行浏览器回归测试时，在项目根目录执行以下命令。

```bash
npm run build
npm test
```

`npm run build` 先运行 TypeScript 检查，再把模型、样式和脚本打包到 [dist/index.html](dist/index.html)。`npm test` 通过 Playwright 启动本机安装的 Microsoft Edge，读取已构建的网页并更新根目录截图。测试覆盖双通路、四站切换、OS 与 Pattern 判定、DPS 欠压隔离及移动端视口。

<details>
<summary>装配对齐回归参考值</summary>

以下间隙沿竖直方向测量，单位为三维场景单位。三组接触面在水平方向的预期偏移均为零。回归脚本以 1e-6 为间隙误差容限。

| 分离度 | 探针至板底 | 板顶至插座 | 插座至焊球 |
| --- | --- | --- | --- |
| 0% | 0 | 0 | 0 |
| 50% | 0.590 | 0.535 | 0.530 |
| 100% | 1.180 | 1.070 | 1.060 |

</details>

### 重建 Blender 模型

仅修改界面或仿真逻辑时，无需重新建模。若调整机械结构或走线，请使用 Blender 5.3，在项目根目录执行以下命令。若 `blender` 未加入 PATH，请替换为本机可执行文件路径。

```bash
blender -b --factory-startup --python-exit-code 1 -P build_ate.py
npm run build
npm test
```

**重建会覆盖** [ATE.blend](ATE.blend)、[ate.glb](ate.glb) 、DBV / DCK / DSF / DRL 四个 GLB 文件、[sites.json](sites.json) 与 [fixtures.json](fixtures.json)。在 Blender 中请仅启用一个 Kit 集合，默认显示 Kit YZP。若直接编辑过 Blender 源文件，请先另存副本。

运行 `node verify-kits.mjs` 可直接检查五套 GLB 的探针、负载板、插座与 DUT 接触面，每套覆盖四站的 A、B、Y、VCC 和 GND。

### 源码导航

| 需要修改的内容 | 入口 |
| --- | --- |
| 机械结构、插座引脚与负载板走线 | [build_ate.py](build_ate.py)、[sites.json](sites.json) |
| 模型加载、同轴线与电源线形变 | [model.ts](model.ts) |
| 棚拍照明、金属表面、遮蔽与丝印 | [studio.ts](studio.ts)、[composite.ts](composite.ts)、[markings.ts](markings.ts) |
| 拾取、相机、爆炸动画与双色追踪 | [scene.ts](scene.ts) |
| 四站测试与器件逻辑 | [Bench.tsx](Bench.tsx)、[simulation.ts](simulation.ts) |
| 电源模型与脚本解释 | [PowerBench.tsx](PowerBench.tsx)、[power.ts](power.ts) |
| 负载板电路与交互界面 | [Board.tsx](Board.tsx)、[main.tsx](main.tsx)、[style.css](style.css) |
| 浏览器回归与截图 | [verify.mjs](verify.mjs) |
