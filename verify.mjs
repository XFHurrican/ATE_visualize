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
await click('关闭测试')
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
await snap('blender-view');await click('PE 仪器卡');await snap('studio-pe');await click('↺ 恢复视角')
for(const pin of ['A','B','Y']){
 await p.getByLabel('PE 信号').selectOption(pin)
 await p.waitForSelector('main[data-paths="1-'+pin+',1-VCC"]')
}
await click('◉ 通道追踪')
await p.waitForSelector('main[data-tracing=false]')
await click('◉ 通道追踪')
await p.waitForSelector('main[data-tracing=true]')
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
await click('Pattern 功能')
await click('仅选当前')
for(const [id,expected] of [['08','00100101'],['86','01010010'],['00','11011010'],['02','10001000'],['32','01110111']]){
 await kitSelect.selectOption('SN74LVC1G'+id)
 await click('Pattern 功能')
 await click('仅选当前')
 await click('四站运行')
 const cell=p.locator('[data-item="Pattern"] .good').first()
 await cell.waitFor({timeout:10000})
 const bits=(await cell.getAttribute('title')).split('\n').map(s=>s.split(' → ')[1][0]).join('')
 assert.equal(bits,expected)
}
await snap('pattern')
await p.setViewportSize({width:390,height:844});await snap('bench-mobile')
await click('关闭测试')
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
