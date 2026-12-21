import {readFileSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
const phoenix=readFileSync('phoenix-base.html','utf8')
const programs=Array.from(phoenix.matchAll(/<pre>([^]*?)<\/pre>/g),m=>m[1])
const signatures=JSON.parse(phoenix.split('const rows=')[1].split('const input=')[0])
writeFileSync('phoenix.json',JSON.stringify({programs,signatures},null,2))

// Use the same signatures, descriptions and executable templates as the editor.
const bundle=await build({
 stdin:{contents:"export * from './four-reference';export * from './test-items';export {devices,initial} from './simulation'",resolveDir:process.cwd()},
 bundle:true,format:'esm',write:false
})
const {reference,conventions,items,labels,template,evaluate,devices,initial}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const known=new Set(reference.map(entry=>entry.name))
for(const chip of Object.keys(devices))for(const item of items){
 const src=template(item,chip)
 for(const [,call] of src.matchAll(/\b(ate\.[\w.]+|print)\s*\(/g))
  if(!known.has(call))throw Error('四站手册缺少 '+call)
}
const entries=reference.map(e=>`<details class="entry">
 <summary><code>${e.name}</code>　${e.title}</summary>
 <pre class="signature">${escape(e.signature)}</pre>
 <p>默认使用　${e.scope}</p>
 ${e.params.length?`<table><tr><th>参数</th><th>类型与单位</th><th>含义与范围</th></tr>${e.params.map(([n,t,d])=>`<tr><td><code>${n}</code></td><td>${t}</td><td>${escape(d)}</td></tr>`).join('')}</table>`:'<p>无参数</p>'}
 <p><b>返回值</b>　${escape(e.result)}</p>
 <p>${escape(e.note)}</p>
 <b>调用片段</b><pre class="example">${escape(e.example)}</pre>
 ${e.used.map(id=>`<a href="#demo-${id}">${labels[id]} ↓</a>`).join('　')}
</details>`).join('')
const full=items.map(id=>{
 const src=template(id,initial.chip)
 const out=evaluate(id,src,initial)
 if(out.error)throw Error(out.error)
 return `<details id="demo-${id}"><summary>${labels[id]}</summary><pre class="program">${escape(src)}</pre><b>S1 默认结果</b><pre class="output">${escape(out.rows[0].map(x=>x.detail).join('\n'))}</pre></details>`
}).join('')
const four=`<section id="four">
<header><b>ATE　/　4 SITE</b><h1>四站 Python API 手册</h1>${known.size-1} 个 ate 接口 · print 调试输出 · 10 个完整程序</header>
${conventions.map(t=>`<p>${escape(t)}</p>`).join('')}
<input type="search" id="lookup" aria-label="搜索四站接口" placeholder="搜索接口、参数、单位或测试项">
<p id="hits"></p>${entries}
<h2 id="scripts">完整测试程序</h2><p>以 SN74LVC1G08 与门为例。可复制到同型号、同测试项的程序编辑器中运行。切换芯片时请使用对应的默认激励。</p>
${full}<p><a href="index.html">打开芯片测试 ↗</a></p></section>
<script>
{
 const field=document.getElementById('lookup'), entries=[...document.querySelectorAll('#four .entry')]
 field.oninput=()=>{
  const key=field.value.trim().toLowerCase()
  const matches=entries.filter(d=>d.textContent.toLowerCase().includes(key))
  for(const d of entries){d.hidden=!matches.includes(d);d.open=matches.length===1&&!d.hidden}
  document.getElementById('hits').textContent=matches.length+' / '+entries.length+' 个条目'
 }
 field.oninput()
 function reveal(){
  const el=document.getElementById(location.hash.slice(1))
  if(el?.tagName==='DETAILS')el.open=true
 }
 addEventListener('hashchange',reveal);reveal()
}
</script>`
writeFileSync('public/phoenix.html',phoenix.replace('<!--FOUR-->',()=>four))

