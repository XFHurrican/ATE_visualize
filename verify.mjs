import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1366,height:850}})
const errors=[]
p.on('pageerror',e=>{console.error(e);errors.push(e)})
await p.goto(new URL('./dist/index.html',import.meta.url).href)
const wait=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
const snap=async name=>{await wait();await p.screenshot({path:name+'.png',timeout:30000})}
await p.waitForSelector('body[data-model=blender]')

const click=t=>p.getByText(t,{exact:true}).last().click()
const kitSelect=p.getByLabel('测试套件',{exact:true})
for(const [id,kit] of [['32','DBV'],['86','DCK'],['00','DSF'],['02','DRL'],['08','YZP']]){
 await kitSelect.selectOption('SN74LVC1G'+id)
 await p.waitForSelector('body[data-kit="'+kit+'"]')
 await wait()
 assert.equal(await p.locator('main').getAttribute('data-paths'),'1-A,1-VCC')
 if(kit==='DBV')await snap('kit-dbv')
 if(kit==='DSF'){
   await click('LB 电路')
   await p.locator('.board').getByText(/5 脚 NC/).waitFor()
   await snap('kit-dsf')
   await click('返回 3D')
 }
}
await snap('blender-view');await click('PE 仪器卡');await snap('studio-pe');await click('↺ 恢复视角');await click('DPS 调试')
const powerRows=p.locator('.power tbody tr')
const nextLine=async n=>{for(let i=0;i<n;i++)await click('单步')}
for(const pin of ['A','B','Y']){
 await p.getByLabel('PE 信号').selectOption(pin)
 await p.waitForSelector('main[data-paths="1-'+pin+',1-VCC"]')
}
await click('◉ 通道追踪')
await p.waitForSelector('main[data-tracing=false]')
await click('◉ 通道追踪')
await p.waitForSelector('main[data-tracing=true]')
await nextLine(2)
assert.equal(await powerRows.first().locator('td').nth(2).innerText(),'3.633')
await nextLine(3)
assert.deepEqual(await p.locator('.power tbody td:last-child').allTextContents(),Array(4).fill('11→1'))
await snap('dps-console')
await click('查看 DPS 板')
await snap('dps-board')
await click('整机')
await click('S2 限流')
await click('运行脚本')
await click('暂停脚本')
await click('继续脚本')
await p.locator('.power .line b').getByText('下电',{exact:true}).waitFor({timeout:17000})
await p.locator('.power .readout').last().click()
assert.deepEqual(await p.locator('.power tbody td:last-child').allTextContents(),['11→1','跳过','11→1','11→1'])
await powerRows.nth(1).click()
await snap('dps-limit')
await p.getByLabel('调试脚本',{exact:true}).fill('pattern.run(10,15)')
await p.getByText(/第 1 行/).waitFor()
assert(await p.getByRole('button',{name:'运行脚本'}).isDisabled())
await click('正常上电')
await click('关闭调试')
await click('复位')
for(const f of [0,50,100]){
await p.locator('input[type=range]').press(f===0?'Home':f===100?'End':'ArrowRight')
if(f===50){const r=await p.locator('input').boundingBox();await p.mouse.click(r.x+r.width/2,r.y+5)}
await wait()
const data=await p.locator('main').evaluate(m=>({...m.dataset}))
console.log(f,data)
if(f===100)await snap('studio-full')
assert.equal(+data.coax,0)
assert.equal(data.peGaps,data.dpsGaps)
JSON.parse(data.gaps).forEach((n,i)=>assert(Math.abs(n-([0,1.18,0,0,1.07,0,0,1.06,0][i]*f/100))<1e-6))

}
await p.mouse.move(700,430);await p.mouse.down();await p.mouse.move(800,460,{steps:5});await p.mouse.up();await p.mouse.wheel(0,-150);await wait();await click('↺ 恢复视角');await click('PE 仪器卡');
await click('复位');await click('▶ 播放');await click('Ⅱ 暂停')
assert(+await p.locator('input').inputValue()<100);await click('◉ 通道追踪');await click('复位');await click('LB 电路');
for(let i=1;i<=4;i++){
 await p.locator('.board .sites').first().getByText('S'+i).click()
 for(const net of ['A','B','Y','VCC','GND']){
   await p.locator('.board .sites').last().getByText(net,{exact:true}).click()
   await p.waitForSelector('main[data-net="'+i+'-'+net+'"]')
   const data=await p.locator('main').evaluate(m=>({...m.dataset}))
   assert.equal(data.paths,i+'-'+(['VCC','GND'].includes(net)?'Y':net)+','+i+'-'+(net==='GND'?'GND':'VCC'))
   assert(JSON.parse(data.gaps).every(n=>n===0));if(net==='VCC'||net==='GND')assert(+data.power<1e-6)
   assert.equal(+data.coax,0)
 }
}
await p.locator('.board .sites').first().getByText('S3').click();await p.locator('.board button').getByText('VCC').click();await snap('board');await click('返回 3D');await click('芯片测试');await p.locator('.bench .sites button').first().click()
const select=(label,value)=>p.getByLabel(label).selectOption(value)
const verdict=async result=>p.locator('.bench .line:first-child b').getByText(result,{exact:true}).waitFor({timeout:15000})
const test=async result=>{await click('四站运行');await verdict(result)}
await test('PASS')
for(const f of ['开路','短路']){
 await select('故障注入',f);await test('FAIL')
 assert.equal(await p.locator('tbody tr').nth(1).locator('td').last().innerText(),f)
 assert.deepEqual(await p.locator('.sites b').allTextContents(),['FAIL','PASS','PASS','PASS']);if(f==='开路') await snap('os')
}
await click('Pattern 功能')
await click('四站运行');await click('暂停测试');await click('继续测试');await verdict('PASS')
const icc=()=>p.locator('tbody tr').nth(2).locator('td').nth(4).innerText()
assert.equal(await icc(),'0.927')
for(const [id,expected] of [['86','01010010'],['00','11011010'],['02','10001000']]){
 await kitSelect.selectOption('SN74LVC1G'+id)
 assert.equal(await p.getByLabel('芯片型号').inputValue(),'SN74LVC1G'+id)
 await test('PASS')
 const bits=await p.locator('tbody tr td:nth-child(3)').allTextContents()
 assert.equal(bits.map(s=>s.split('/')[1].trim()).join(''),expected)
}
await select('芯片型号','SN74LVC1G32')
await test('PASS')
assert.equal(await icc(),'0.003')
await select('向量速率','20');await select('输出负载','30')
await select('故障注入','响应翻转');await test('FAIL')
assert.equal(await p.locator('tbody tr').nth(1).locator('td').nth(4).innerText(),'2.676')
await p.locator('tbody tr').nth(4).click()
await snap('pattern')
await p.setViewportSize({width:390,height:844});await snap('bench-mobile')
await click('关闭测试');await click('DPS 调试');await nextLine(2);await snap('dps-mobile');await click('关闭调试')
await p.locator('input').press('End');await snap('studio-mobile')
// Read the actual moving gap instead of the rounded slider label.
await click('复位')
const motion=await p.evaluate(async()=>{
 const el=document.querySelector('main')
 const position=()=>JSON.parse(el.dataset.peGaps)[1]/1.18
 const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 const button=document.querySelector('footer .play')
 const samples=[]
 button.click()
 while(true){
   const t=await tick()
   samples.push([t,position()])
   if(position()>=1-1e-12||t-samples[0][0]>6000)break
 }
 return samples
})
const duration=motion.at(-1)[0]-motion[0][0]
console.log('motion ms',duration,'frames',motion.length)
assert(Math.abs(motion.at(-1)[1]-1)<1e-12)
assert(duration>=1050&&duration<1400)
for(let i=1;i<motion.length;i++){
 const [t,value]=motion[i]
 assert(value>=motion[i-1][1]&&value<=1)
 assert(Math.abs(value-(1-Math.max(0,1-(t-motion[0][0])/1100)**3))<.0001)
}
await click('▶ 播放')
await p.waitForFunction(()=>+document.querySelector('footer input').value<90)
await click('Ⅱ 暂停')
const frozen=await p.locator('main').getAttribute('data-gaps')
await wait()
assert.equal(await p.locator('main').getAttribute('data-gaps'),frozen)
await click('▶ 播放')
await wait()
assert(JSON.parse(await p.locator('main').getAttribute('data-gaps'))[1]>=JSON.parse(frozen)[1])
await click('复位')
assert.equal(errors.length,0);console.log('PASS')
}finally{await browser.close()}
