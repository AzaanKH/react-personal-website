// node run.mjs --url / --port 5601 --gpu metal|soft --cpu 1 --phone --n 5 --trace (wrap GL) --prof out.cpuprofile --look x --wait 6000
import {parseArgs} from 'node:util'; import fs from 'node:fs'; import {createRequire} from 'node:module'
const require=createRequire(new URL('./app/package.json',import.meta.url)); const {chromium,devices}=require('@playwright/test')
const {values:o}=parseArgs({options:{url:{type:'string',default:'/'},port:{type:'string',default:'5601'},gpu:{type:'string',default:'metal'},cpu:{type:'string',default:'1'},phone:{type:'boolean'},n:{type:'string',default:'5'},trace:{type:'boolean'},prof:{type:'string'},look:{type:'string'},wait:{type:'string',default:'6000'},shot:{type:'string'},reduced:{type:'boolean'},raw:{type:'boolean'},cold:{type:'boolean'},patch:{type:'string'}}})
const b=await chromium.launch({executablePath:process.env.CHROME,args:o.gpu==='metal'?['--headless=new','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu']})
const med=a=>{a=[...a].sort((x,y)=>x-y);return a.length?`${Math.round(a[a.length>>1])} (${Math.round(a[0])}-${Math.round(a.at(-1))})`:'-'}
const res=[]
for(let i=0;i<+o.n;i++){
 const c=await b.newContext({...(o.phone?devices['Pixel 8']:{viewport:{width:1440,height:900},deviceScaleFactor:2}),timezoneId:'America/Los_Angeles',reducedMotion:o.reduced?'reduce':'no-preference'})
 const p=await c.newPage(); p.on('pageerror',e=>console.log('ERR',e.message))
 if(o.look) await p.addInitScript(l=>localStorage.setItem('room_look_v1',l),o.look)
 if(o.patch) await p.addInitScript(fs.readFileSync(o.patch,'utf8'))
 if(o.cold) await p.addInitScript(seed=>{const P=WebGL2RenderingContext.prototype,f=P.shaderSource;P.shaderSource=function(sh,src){const i=src.lastIndexOf('}');const add=/pc_fragColor|gl_FragColor/.test(src)?`gl_FragColor.r+=${seed}*1e-6;`:/gl_Position/.test(src)?`gl_Position.x+=${seed}*1e-6;`:'';return f.call(this,sh,src.slice(0,i)+add+src.slice(i))}},(Math.random()+.1).toFixed(9))
 await p.addInitScript(trace=>{
  const M=window.__m={lt:[],frames:[],gl:{},ready:0,ev:[]}
  new PerformanceObserver(l=>{for(const e of l.getEntries())M.lt.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true})
  new MutationObserver(()=>{const c=document.querySelector('canvas.loaded');if(c&&!M.ready){M.ready=performance.now();}}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['class']})
  const P=WebGL2RenderingContext.prototype; let draws=0,last=0
  const clear=P.clear; P.clear=function(...a){const t=performance.now(); M.frames.push(t); return clear.apply(this,a)}
  if(trace) for(const k of Object.getOwnPropertyNames(P)){const d=Object.getOwnPropertyDescriptor(P,k); if(typeof d.value!=='function')continue; const f=d.value
   P[k]=function(...a){const t=performance.now();const r=f.apply(this,a);const dt=performance.now()-t;const g=M.gl[k]??=[0,0,0];g[0]++;g[1]+=dt;if(!M.ready){g[2]+=dt} if(dt>4)M.ev.push([k,Math.round(t),Math.round(dt)]);return r}}
  const gc=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(...a){const t=performance.now();const r=gc.apply(this,a);if(/webgl/.test(a[0])){M.ctx??=t;M.ctxMs=(M.ctxMs||0)+performance.now()-t; M.ren??=r&&r.getParameter(r.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??r.RENDERER)}return r}
 },!!o.trace)
 const s=await c.newCDPSession(p); if(+o.cpu>1)await s.send('Emulation.setCPUThrottlingRate',{rate:+o.cpu})
 if(o.prof){await s.send('Profiler.enable');await s.send('Profiler.setSamplingInterval',{interval:200});await s.send('Profiler.start')}
 await p.goto(`http://127.0.0.1:${o.port}${o.url}`,{waitUntil:'commit'})
 await p.waitForFunction(()=>window.__m.ready,null,{timeout:90000}); await p.waitForTimeout(+o.wait)
 if(o.prof&&i===+o.n-1){const {profile}=await s.send('Profiler.stop');fs.writeFileSync(o.prof,JSON.stringify(profile))}
 if(o.shot&&i===0)await p.screenshot({path:o.shot})
 globalThis.LOG=(await p.evaluate(()=>window.__log)).join("\n");const m=await p.evaluate(()=>({...window.__m,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime})); res.push(m); await c.close()
}
console.log('renderer',res[0].ren)
console.log(JSON.stringify({url:o.url,gpu:o.gpu,cpu:o.cpu,phone:!!o.phone,n:o.n,look:o.look}))
console.log('fcp',med(res.map(r=>r.fcp)),'| ctx start',med(res.map(r=>r.ctx)),'| ready',med(res.map(r=>r.ready)),'| build',med(res.map(r=>r.ready-r.ctx)),
 '| build longtask',med(res.map(r=>Math.max(0,...r.lt.filter(([t,d])=>t<=r.ready&&t+d>r.ctx).map(x=>x[1])))),
 '| LT after ready sum',med(res.map(r=>r.lt.filter(([t])=>t>r.ready).reduce((a,x)=>a+x[1],0))),'n',med(res.map(r=>r.lt.filter(([t])=>t>r.ready).length)),'max',med(res.map(r=>Math.max(0,...r.lt.filter(([t])=>t>r.ready).map(x=>x[1])))),'| clears',med(res.map(r=>r.frames.length)),'last',med(res.map(r=>r.frames.at(-1)-r.ready)))
if(o.raw||o.trace){const r=res.at(-1);console.log('LT',JSON.stringify(r.lt.map(x=>x.map(Math.round))),'ready',Math.round(r.ready));console.log('clears after ready',r.frames.filter(t=>t>r.ready).map(t=>Math.round(t-r.ready)).slice(0,60).join(' '))}
if(o.trace){const r=res.at(-1);console.log(Object.entries(r.gl).sort((a,b)=>b[1][1]-a[1][1]).slice(0,14).map(([k,v])=>`${k} n=${v[0]} ${v[1].toFixed(0)}ms (before ready ${v[2].toFixed(0)})`).join('\n'));console.log(JSON.stringify(r.ev.slice(0,60)))}
console.log(LOG);await b.close()
