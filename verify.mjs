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
await p.waitForSelector('canvas')
await snap('overview')
const click=t=>p.getByText(t,{exact:true}).last().click()
await click('复位')
for(const f of [0,50,100]){
await p.locator('input[type=range]').press(f===0?'Home':f===100?'End':'ArrowRight')
if(f===50){const r=await p.locator('input').boundingBox();await p.mouse.click(r.x+r.width/2,r.y+5)}
await wait()
const data=await p.locator('main').evaluate(m=>({...m.dataset}))
console.log(f,data)
assert.equal(+data.coax,0)
JSON.parse(data.gaps).forEach((n,i)=>assert(Math.abs(n-([0,1.18,0,0,1.07,0,0,1.06,0][i]*f/100))<1e-6))
await snap('position'+f)
}
await p.mouse.move(700,430);await p.mouse.down();await p.mouse.move(800,460,{steps:5});await p.mouse.up();await p.mouse.wheel(0,-150);await wait();await click('↺ 恢复视角');await click('PE 仪器卡');await snap('pe')
await click('复位');await click('▶ 播放');await click('Ⅱ 暂停')
assert(+await p.locator('input').inputValue()<100);await click('◉ 通道追踪');await click('测试演示');await click('运行测试');await p.getByText('PASS').waitFor()
await p.locator('input[type=checkbox]').check();await click('运行测试');await p.getByText(/FAIL/).waitFor()
await snap('wave');await click('关闭演示')
await p.setViewportSize({width:390,height:844});await p.locator('input').press('End');await snap('mobile')
assert.equal(errors.length,0);console.log('PASS')
}finally{await browser.close()}


