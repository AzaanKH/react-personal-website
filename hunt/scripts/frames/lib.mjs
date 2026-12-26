import { chromium } from '@playwright/test'
export const PORT=process.env.PORT||5311
export async function launch(gpu){
  const b=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/Users/azaankhalfe/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',args:gpu==='metal'?['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']:[]})
  b.cdp=await b.newBrowserCDPSession(); return b
}
export const cpu=async b=>{const {processInfo}=await b.cdp.send('SystemInfo.getProcessInfo');const o={};for(const p of processInfo)o[p.type]=(o[p.type]||0)+p.cpuTime;return o}
const init=(count)=>{
  const S=window.__S={raf:0,draws:0,tris:0,uni:0,frames:0,fb:0,passes:0,rafms:0,react:0,clears:0,shadow:0,gbcr:0,timers:0,fetches:0,intervals:[],max:0,perFrame:[]}
  const raf=window.requestAnimationFrame.bind(window)
  let cur=0
  window.requestAnimationFrame=f=>raf(t=>{S.raf++;const a=performance.now(),d=S.draws;try{return f(t)}finally{const e=performance.now()-a;S.rafms+=e;if(S.draws>d||e>1.5){S.perFrame.push(+e.toFixed(2))}}})
  const si=window.setInterval.bind(window);window.setInterval=(f,ms,...a)=>{S.intervals.push(ms);return si((...x)=>{S.timers++;return f(...x)},ms,...a)}
  const st=window.setTimeout.bind(window);window.setTimeout=(f,ms,...a)=>st((...x)=>{S.timers++;return typeof f==='function'?f(...x):0},ms,...a)
  const fe=window.fetch.bind(window);window.fetch=(...a)=>{S.fetches++;return fe(...a)}
  if(!count)return
  const g=Element.prototype.getBoundingClientRect;Element.prototype.getBoundingClientRect=function(){S.gbcr++;return g.call(this)}
  const P=WebGL2RenderingContext.prototype
  const wrap=(n,h)=>{const o=P[n];P[n]=function(...a){h.call(this,a);return o.apply(this,a)}}
  const tri=(m,c)=>m===4?c/3:0
  wrap('drawElements',function(a){S.draws++;S.tris+=tri(a[0],a[1])});wrap('drawArrays',function(a){S.draws++;S.tris+=tri(a[0],a[2])})
  wrap('drawElementsInstanced',function(a){S.draws++;S.tris+=tri(a[0],a[1])*a[4]});wrap('drawArraysInstanced',function(a){S.draws++;S.tris+=tri(a[0],a[2])*a[3]})
  for(const k of Object.getOwnPropertyNames(P))if(/^uniform\d|^uniformMatrix/.test(k))wrap(k,()=>{S.uni++})
  wrap('clear',()=>{S.clears++});wrap('bindFramebuffer',()=>{S.fb++})
}
export async function open(b,{url,look,phone,throttle=1,count,theme='light',reduced,w=1440,h=900,dpr=1}){
  const ctx=await b.newContext(phone?{viewport:{width:412,height:839},deviceScaleFactor:2.6,isMobile:true,hasTouch:true}:{viewport:{width:w,height:h},deviceScaleFactor:dpr})
  if(reduced)await ctx.close
  const page=await ctx.newPage()
  if(reduced)await page.emulateMedia({reducedMotion:'reduce'})
  await page.addInitScript(([look,theme])=>{localStorage.setItem('v8-theme',theme);if(look)localStorage.setItem('room_look_v1',JSON.stringify({look}))},[look,theme])
  await page.addInitScript(init,count)
  const origin='http://127.0.0.1:'+PORT
  await page.route(u=>u.origin!==origin,r=>r.fulfill({status:r.request().resourceType()==='image'?404:503,body:''}))
  const cdp=await ctx.newCDPSession(page);await cdp.send('Performance.enable')
  await page.goto(origin+url,{waitUntil:'domcontentloaded'})
  if(url==='/'||url.startsWith('/room'))await page.locator('.model-view canvas.loaded').waitFor({timeout:60000,state:'attached'})
  if(throttle>1)await cdp.send('Emulation.setCPUThrottlingRate',{rate:throttle})
  page.cdp=cdp;page.b=b;return page
}
const zero=()=>{const S=window.__S;for(const k in S)if(typeof S[k]==='number')S[k]=0;S.perFrame=[]}
const met=async p=>Object.fromEntries((await p.cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
export async function sample(p,ms,act){
  await p.evaluate(zero);const m=await met(p),c=await cpu(p.b),t=Date.now()
  if(act)await act();const left=ms-(Date.now()-t);if(left>0)await new Promise(r=>setTimeout(r,left))
  const c2=await cpu(p.b),m2=await met(p),s=(Date.now()-t)/1000,S=await p.evaluate(()=>window.__S)
  const pf=S.perFrame.sort((a,b)=>a-b),q=x=>pf[Math.min(pf.length-1,Math.floor(pf.length*x))]
  return {s:+s.toFixed(1),raf_s:+(S.raf/s).toFixed(1),drawn_s:+(pf.length/s).toFixed(1),draws:S.draws,tris:Math.round(S.tris),uni:S.uni,clears:S.clears,timers:S.timers,fetches:S.fetches,gbcr:S.gbcr,
   p50:q(.5),p95:q(.95),max:pf.at(-1),layouts_s:+((m2.LayoutCount-m.LayoutCount)/s).toFixed(1),styles_s:+((m2.RecalcStyleCount-m.RecalcStyleCount)/s).toFixed(1),
   main_pct:+((m2.TaskDuration-m.TaskDuration)/s*100).toFixed(1),rend_cpu:+((c2.renderer-c.renderer)/s*100).toFixed(1),gpu_cpu:+(((c2.GPU??0)-(c.GPU??0))/s*100).toFixed(1)}
}
