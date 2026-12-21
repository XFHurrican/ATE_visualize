import {build} from 'esbuild'
import assert from 'node:assert/strict'

// Bundle only the local TS modules, never the editable Python text.
const bundle=await build({
 stdin:{contents:"export * from './test-items';export {devices,initial} from './simulation'",resolveDir:process.cwd()},
 bundle:true,format:'esm',write:false
})
const api=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const {devices,initial,evaluate,template,items}=api
for(const chip of Object.keys(devices)){
 for(const id of items){
  const code=template(id,chip)
  const result=evaluate(id,code,{...initial,chip})
  assert.equal(result.error,'',chip+' '+id+' '+result.error)
  assert.equal(result.rows.length,4)
  assert(result.rows.every(r=>r.length>0&&r.every(x=>x.pass)),chip+' '+id)
  if(!['OS','Pattern'].includes(id)){
   assert(code.includes('ate.relay.power')&&code.includes('ate.limits.apply')&&code.includes('finally:'))
   assert(result.logs.every(l=>l.at(-1).includes('VCC 断开')),id+' '+result.error+' '+result.logs[0].at(-1))
   assert.equal(result.rows[0].length,['TPD','IIH','IIL'].includes(id)?2:1)
  }
 }
}
function modify(id,find,replace){
 const code=template(id,initial.chip)
 const src=code.replace(find,replace)
 assert.notEqual(src,code,find)
 return evaluate(id,src,initial)
}
function good(id,find,replace){
 const result=modify(id,find,replace)
 assert.equal(result.error,'')
 return result.rows.map(r=>r[0])
}
const volts=good('VOH','-4e-3','-8e-3')
assert.equal(volts[0].value,'3.0184 V')
assert.equal(good('VOL','4e-3','8e-3')[0].value,'0.2336 V')
assert.equal(good('IIH','fvmi(pin, force_v=vcc','fvmi(pin, force_v=0')[0].value,'-0.116 µA')
assert.equal(good('IIL','fvmi(pin, force_v=0','fvmi(pin, force_v=vcc')[0].value,'0.132 µA')
assert.equal(good('ICC','high=10','high=3.2').filter(r=>r.pass).length,3)
assert.equal(good('DICC','rate_mhz=10','rate_mhz=20')[0].value,'1.01778 mA')
assert.equal(good('DICC',/vectors = [^]*?ate.digital.timing/,'vectors = ("00", "01")\n    ate.digital.timing')[0].value,'0.00303 mA')
assert.equal(good('TPD','load_pf=15','load_pf=30')[0].value,'4.28 ns')
assert.equal(good('AI','high=1','high=0.6').filter(r=>!r.pass).length,1)
assert(good('AI','0.2e-6','0.02e-6').every(r=>!r.pass))
assert(good('ICC','range_a=25e-6','range_a=1e-6').every(r=>!r.pass&&r.detail.includes('超量程')))
assert(good('VOH','-0.3, 3.6','-0.3, 2.9').every(r=>!r.pass&&r.detail.includes('限压')))
for(const [id,find,replace,expected] of [
 ['ICC','ate.relay.pin("A,B,Y", on=True, wait_ms=2)','','未接通'],
 ['TPD','start_edge="rise"','start_edge="fall"','边沿'],
 ['IIH','state="hiz"','state="low"','不能驱动'],
 ['VOH','force_a=-4e-3','force_a=-1','force_a'],
 ['VOL','unit="V"','unit="mA"','单位'],
 ['DICC','ate.digital.start(vectors)','','需要'],
 ['AI','scales=(0.2e-6','scales=(0','缩放量'],
 ['ICC','ate.dps.measure_i','window.alert','未知四站接口']
]){
 const result=modify(id,find,replace)
 assert(result.error.includes(expected)&&/^L\d+/.test(result.error),id+' '+result.error)
 assert(result.rows.every(r=>!r.length))
 assert(result.logs.every(l=>l.at(-1).includes('VCC 断开')),id+' '+result.error+' '+result.logs[0].at(-1))
}
console.log('PASS 5 chips × 10 items × 4 sites, parameter changes, clamps, errors and cleanup')


