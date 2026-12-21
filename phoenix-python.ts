// Host objects are never exposed. The interpreter can only call the supplied instrument dispatcher.
export type Value = string | number | boolean | Value[] | Map<number|string,Value> | null
type Call=(name:string,args:Value[],kw:Map<string,Value>,line:number,site?:number)=>Value
type Expr=()=>Value
type Statement=()=>void
const stop=Symbol('break')
export function interpret(code:string,call:Call){
 if(code.length>16000)throw Error('最多 16000 字符')
 const lines:{n:number,indent:number,t:string[]}[]=[]
 let depth=0,n=0,budget=30000,site:number|undefined
 const vars=new Map<string,Value>()
 function fail(msg:string):never{throw Error('L'+n+' · '+msg)}
 function tick(){if(--budget<0)fail('执行步数超限')}
 for(const raw of code.split('\n')){
  n++
  if(n>400||raw.includes('\t'))fail('限 400 行，使用空格缩进')
  const t:string[]=depth?lines.at(-1)!.t:[]
  let s=raw.trim()
  while(s&&!s.startsWith('#')){
   const token=/^(?:"[^"]*"|'[^']*'|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*|==|[()[\],:=+*\-])/.exec(s)?.[0]
   if(!token)fail('无法解析 '+s.slice(0,20))
   if(!depth&&!t.length)lines.push({n,indent:raw.length-raw.trimStart().length,t})
   t.push(token)
   if(token==='('||token==='[')depth++
   if(token===')'||token===']')depth--
   if(depth<0||depth>24)fail('括号不匹配或嵌套过深')
   s=s.slice(token.length).trimStart()
  }
 }
 if(depth||!lines.length)fail('缺少右括号或代码为空')
 let pos=0
 function block(indent:number,level:number,loop:boolean):Statement{
  if(level>10)fail('缩进过深')
  const body:Statement[]=[]
  while(pos<lines.length&&lines[pos].indent>=indent){
   const row=lines[pos++],t=row.t
   n=row.n
   if(row.indent!==indent)fail('缩进不一致')
   let i=0
   function take(x:string){if(t[i]!==x)return false;i++;return true}
   function need(x:string){if(!take(x))fail('需要 '+x)}
   function name(){const k=t[i++];if(!k||!/^\w+$/.test(k)||/^\d/.test(k))fail('需要变量名');return k}
   function expr(rank=0):Expr{
    const k=t[i++]
    let f:Expr
    if(!k)fail('缺少表达式')
    if(k==='('){
     const items=[expr()]
     while(take(',')&&t[i]!==')')items.push(expr())
     need(')')
     f=()=>items.map(x=>x())
    }else if(k==='-'||k==='not'){
     const x=expr(k==='-'?3:0)
     f=()=>{const v=x();if(k==='not')return !truth(v);if(typeof v!=='number')fail('负号需要数字');return -v}
    }else if(/^["']/.test(k))f=()=>k.slice(1,-1)
    else if(Number.isFinite(Number(k)))f=()=>Number(k)
    else if(k==='True'||k==='False')f=()=>k==='True'
    else if(take('(')){
     const args:Expr[]=[],kw=new Map<string,Expr>()
     while(t[i]!==')'){
      if(t[i+1]==='='){
       const key=name();need('=')
       if(kw.has(key))fail('重复参数 '+key)
       kw.set(key,expr())
      }else{if(kw.size)fail('位置参数必须在前');args.push(expr())}
      if(!take(','))break
     }
     need(')')
     f=()=>call(k,args.map(x=>x()),new Map([...kw].map(([key,x])=>[key,x()])),row.n,site)
    }else f=()=>vars.has(k)?vars.get(k)!:fail('未知变量 '+k)
    while(take('[')){
     const prev=f,key=expr();need(']')
     f=()=>{
      const a=prev(),b=key()
      if(a instanceof Map&&(typeof b==='number'||typeof b==='string')&&a.has(b))return a.get(b)!
      if(Array.isArray(a)&&typeof b==='number'&&a[b]!==undefined)return a[b]
      return fail('不存在的 Site、引脚或下标')
     }
    }
    while(true){
     const op=t[i],p=op==='*'?3:op==='+'?2:op==='=='?1:0
     if(p<=rank)break
     i++
     const left=f,right=expr(p)
     f=()=>{
      const a=left(),b=right()
      if(op==='==')return a===b
      if(op==='+'&&typeof a==='string'&&typeof b==='string'&&a.length+b.length<1024)return a+b
      if(typeof a!=='number'||typeof b!=='number')fail('运算类型错误')
      const result=op==='+'?a+b:a*b
      return Number.isFinite(result)?result:fail('数值溢出')
     }
    }
    return f
   }
   function truth(x:Value){return Array.isArray(x)?x.length>0:!!x}
   function nested(inLoop=loop){
    need(':')
    if(i!==t.length||!lines[pos]||lines[pos].indent<=indent)fail('需要缩进代码块')
    return block(lines[pos].indent,level+1,inLoop)
   }
   let fn:Statement
   if(take('for')){
    const names=[name()]
    while(take(','))names.push(name())
    need('in')
    const seq=expr(),run=nested(true)
    fn=()=>{
     const values=seq(),old=site
     if(!Array.isArray(values))fail('for 需要元组')
     try{for(const item of values){
      tick()
      const group=names.length===1?[item]:item
      if(!Array.isArray(group)||group.length!==names.length)fail('循环变量数量不匹配')
      names.forEach((k,j)=>vars.set(k,group[j]))
      if(typeof item==='number')site=item
      run()
     }}catch(e){if(e!==stop)throw e}finally{site=old}
    }
   }else if(take('if')){
    const condition=expr(),run=nested()
    fn=()=>{if(truth(condition()))run()}
   }else if(take('try')){
    const run=nested(),end=lines[pos++]
    if(!end||end.indent!==indent||end.t.join('')!=='finally:'||!lines[pos]||lines[pos].indent<=indent)fail('需要 finally 块')
    const cleanup=block(lines[pos].indent,level+1,loop)
    fn=()=>{try{run()}finally{cleanup()}}
   }else if(loop&&take('break'))fn=()=>{throw stop}
   else{
    const key=t[1]==='='?name():null
    if(key)need('=')
    const x=expr()
    fn=()=>{const v=x();if(key)vars.set(key,v)}
   }
   if(i!==t.length)fail('多余内容 '+t[i])
   body.push(()=>{n=row.n;tick();try{fn()}catch(e){if(e===stop||/^L\d+/.test((e as Error).message))throw e;fail((e as Error).message)}})
  }
  return ()=>{for(const run of body)run()}
 }
 block(0,0,false)()
}


