const { createDistServer } = await import((process.env.SITE ?? '../repo') + '/scripts/serve-dist.js')
import { chromium, devices } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
export const PORT = Number(process.env.PORT ?? 6100 + Math.floor(Math.random()*800))
export const BASE = `http://127.0.0.1:${PORT}`
const cover = readFileSync(path.join(import.meta.dirname, '../repo/public/room/cap/cap-front-640.webp'))
export function init() {
  const G = window.__gpu = { ctx: [], lost: 0 }
  const P = WebGL2RenderingContext.prototype
  const st = new WeakMap(), rec = new WeakMap()
  const BPP = { 0x8058:4,0x8C43:4,0x881A:8,0x8C3A:4,0x8229:1,0x81A6:4,0x88F0:4,0x8CAC:4,0x81A5:2,0x1908:4,0x1907:4,0x1903:1,0x8C41:4,0x822B:2,0x822D:2,0x822F:4,0x8815:8,0x8814:16 }
  const get = gl => { let s = st.get(gl); if (!s) { s = { tex:new Map(), rb:new Map(), buf:new Map(), prog:0, vao:0, fb:0, bound:{}, draws:0, made:0, gl:new WeakRef(gl), lost:false }; st.set(gl,s); G.ctx.push(s) } return s }
  const wrap = (n,f) => { const o = P[n]; P[n] = function(...a){ return f(get(this), () => o.apply(this,a), a) } }
  for (const [k,N] of [['tex','Texture'],['rb','Renderbuffer'],['buf','Buffer']]) {
    wrap('create'+N,(s,go)=>{ const r = go(); const o={b:0,i:''}; rec.set(r,o); s[k].set(o,o); s.made++; return r })
    wrap('delete'+N,(s,go,[x])=>{ if(x) s[k].delete(rec.get(x)); return go() })
    wrap('bind'+N,(s,go,[t,x])=>{ s.bound[k+t]=x&&rec.get(x); return go() })
  }
  for (const [k,N] of [['prog','Program'],['vao','VertexArray'],['fb','Framebuffer']]) {
    wrap('create'+N,(s,go)=>{ s[k]++; if(k==='prog') s.progMade=(s.progMade??0)+1; return go() }); wrap('delete'+N,(s,go,[x])=>{ if(x) s[k]--; return go() })
  }
  const set=(s,k,t,b,i)=>{ const o=s.bound[k+t]; if(o){o.b=b;o.i=i} }
  wrap('texStorage2D',(s,go,[t,l,f,w,h])=>{ let b=0; for(let j=0;j<l;j++) b+=Math.max(1,w>>j)*Math.max(1,h>>j); b*=(BPP[f]??4)*(t===0x8513?6:1); set(s,'tex',t,b,`${w}x${h}x${l} ${f.toString(16)}`); return go() })
  wrap('texImage2D',(s,go,a)=>{ if(a.length>=9&&a[1]===0) set(s,'tex',a[0],a[3]*a[4]*(BPP[a[2]]??4),`${a[3]}x${a[4]} img`); return go() })
  wrap('texImage3D',(s,go,a)=>go())
  wrap('renderbufferStorageMultisample',(s,go,[t,n,f,w,h])=>{ set(s,'rb',t,w*h*(BPP[f]??4)*Math.max(1,n),`${w}x${h} ms${n} ${f.toString(16)}`); return go() })
  wrap('renderbufferStorage',(s,go,[t,f,w,h])=>{ set(s,'rb',t,w*h*(BPP[f]??4),`${w}x${h} ${f.toString(16)}`); return go() })
  wrap('bufferData',(s,go,a)=>{ const n=typeof a[1]==='number'?a[1]:a[1]?.byteLength??0; set(s,'buf',a[0],n,''); return go() })
  for (const n of ['drawElements','drawArrays']) wrap(n,(s,go)=>{ s.draws++; return go() })
  const og = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function(t,...a){ const c=og.call(this,t,...a); if(c&&t==='webgl2'&&!st.has(c)){ const s=get(c); this.addEventListener('webglcontextlost',()=>{ G.lost++ }) } return c }
  const sum=m=>[...m.values()].reduce((x,{b})=>x+b,0)
  G.read=()=>{ const live=G.ctx.filter(s=>s.gl.deref()&&!s.gl.deref().isContextLost()); return { ctxMade:G.ctx.length, ctxLive:live.length, lost:G.lost, per: live.map(s=>({ tex:s.tex.size, texMB:+(sum(s.tex)/1e6).toFixed(1), rb:s.rb.size, rbMB:+(sum(s.rb)/1e6).toFixed(1), buf:s.buf.size, bufMB:+(sum(s.buf)/1e6).toFixed(2), prog:s.prog, progMade:s.progMade, vao:s.vao, fb:s.fb, draws:s.draws, size:s.gl.deref().drawingBufferWidth+'x'+s.gl.deref().drawingBufferHeight })) } }
  G.list=i=>[...G.ctx[i].tex.values(),...G.ctx[i].rb.values()].map(o=>o.i+' '+(o.b/1e6).toFixed(2)).sort()
  // React commits
  const R = window.__react = { commits:0, rendered:0, names:{} }
  const walk=f=>{ while(f){ const p=f.alternate; const done=p&&p===f.__seen; const ran=(f.tag===0||f.tag===11||f.tag===15||f.tag===1)&&(f.flags&1); if(ran&&(!p||p.memoizedProps!==f.memoizedProps||p.memoizedState!==f.memoizedState||p.ref!==f.ref||f.flags&1)){ R.rendered++; const n=f.type?.name||f.type?.render?.name||'?'; R.names[n]=(R.names[n]??0)+1 } if(!p||p.child!==f.child) walk(f.child); f=f.sibling } }
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__={ renderers:new Map(), supportsFiber:true, inject(){return 1}, onCommitFiberRoot(id,root){ R.commits++; if(R.deep) walk(root.current) }, onCommitFiberUnmount(){}, onPostCommitFiberRoot(){}, checkDCE(){} }
  R.reset=()=>{ R.commits=R.rendered=0; R.names={}; R.deep=true }
  // Event timing and long tasks
  const E = window.__ev = { events:[], loaf:[] }
  new PerformanceObserver(l=>{ for(const e of l.getEntries()) if(e.interactionId) E.events.push({n:e.name,d:e.duration,delay:e.processingStart-e.startTime,proc:e.processingEnd-e.processingStart}) }).observe({type:'event',durationThreshold:16,buffered:true})
  try { new PerformanceObserver(l=>{ for(const e of l.getEntries()) E.loaf.push({t:Math.round(e.startTime),d:Math.round(e.duration),b:Math.round(e.blockingDuration)}) }).observe({type:'long-animation-frame',buffered:true}) } catch {}
}
export async function start({ gpu=true, phone=false, throttle=1, dark=false, instrument=true, args=[], storage={} }={}) {
  const server = createDistServer()
  const raw = server.listeners('request')[0]
  await new Promise(r=>server.listen(PORT,'127.0.0.1',r))
  const browser = await chromium.launch({ executablePath: '/Users/azaankhalfe/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', args:['--headless=new','--js-flags=--expose-gc','--enable-precise-memory-info',...(gpu?['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']:[]),...args] })
  const context = await browser.newContext({ ...(phone?devices['Pixel 8']:{ viewport:{width:1440,height:900}, deviceScaleFactor:2 }), timezoneId:'America/Los_Angeles' })
  const page = await context.newPage()
  if (instrument) await page.addInitScript(init)
  await page.addInitScript(s=>{ try { localStorage.setItem('v8-theme','light'); for (const [k,v] of Object.entries(s)) localStorage.setItem(k,v) } catch {} }, storage)
  await page.route(u=>u.origin!==BASE, r=>r.request().resourceType()==='image'?r.fulfill({status:200,contentType:'image/webp',headers:{'access-control-allow-origin':'*'},body:cover}):r.fulfill({status:503,body:''}))
  page.on('pageerror',e=>console.log('PAGEERROR',e.message)); page.on('console',m=>{ if(['error','warning'].includes(m.type())&&!/Failed to load/.test(m.text())) console.log('CONSOLE',m.text().slice(0,200)) })
  const cdp = await context.newCDPSession(page)
  await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable')
  if (throttle>1) await cdp.send('Emulation.setCPUThrottlingRate',{rate:throttle})
  const metrics = async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
  const gc = async()=>{ for(let i=0;i<3;i++){ await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(120) } }
  const snap = async(label,collect=true)=>{ if(collect) await gc(); const m=await metrics(); const g=await page.evaluate(()=>window.__gpu?.read()); const d=await cdp.send('Memory.getDOMCounters'); const o={ label, heapMB:+(m.JSHeapUsedSize/1e6).toFixed(2), nodes:d.nodes, docs:d.documents, listeners:d.jsEventListeners, gpu:g }; console.log(JSON.stringify(o)); return o }
  const stop = async()=>{ await browser.close(); server.closeAllConnections(); server.close() }
  return { page, cdp, metrics, gc, snap, stop, browser, context }
}
export const med=a=>{ const s=[...a].sort((x,y)=>x-y); return s[s.length>>1] }
export const stat=a=>`${Math.round(med(a))} (${Math.round(Math.min(...a))}-${Math.round(Math.max(...a))}, n=${a.length})`
