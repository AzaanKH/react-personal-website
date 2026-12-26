import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path'
const {chromium}=createRequire(process.cwd()+'/x.js')('@playwright/test')
const W=import.meta.dirname;const L={};for(const e of ['profile','recent','games'])L[e]=fs.readFileSync(`${W}/live/api_steam_endpoint_${e}${e==='recent'?'_count_10':''}.json`,'utf8')
const med=a=>{a=a.map(x=>x??Infinity).sort((x,y)=>x-y);return `${a[a.length>>1]?.toFixed?.(0)} [${a[0].toFixed(0)}-${a.at(-1).toFixed(0)}]`}
const b=await chromium.launch({executablePath:process.env.CH})
// scenarios: live function-miss latencies, CDN hit latencies, one hung endpoint
const S={miss:{profile:330,recent:550,games:720},hit:{profile:43,recent:43,games:43},'library times out (8s)':{profile:330,recent:550,games:8330}}
for(const v of ['h-before','h-after']){const srv=http.createServer((q,r)=>{const f=path.join(W,v,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('content-type',f.endsWith('js')?'text/javascript':f.endsWith('css')?'text/css':'text/html');r.end(fs.readFileSync(f))}).listen(5622)
for(const cache of ['none','expired'])for(const [name,lat] of Object.entries(S)){const R=[],M=[];let sk=0;const n=name.includes('8s')?5:9
 for(let i=0;i<n;i++){const c=await b.newContext();const p=await c.newPage()
 await p.route('**/api/steam**',async r=>{const e=new URL(r.request().url()).searchParams.get('endpoint');await new Promise(z=>setTimeout(z,lat[e]));const bad=lat[e]>8000;await r.fulfill({status:bad?504:200,contentType:'application/json',body:bad?'{"error":"Steam API timed out"}':L[e]}).catch(()=>{})})
 await p.route(/^https:/,r=>r.abort())
 if(cache==='expired')await p.addInitScript(L=>{for(const e in L)localStorage.setItem('steam_cache_'+e,JSON.stringify({data:JSON.parse(L[e]),timestamp:Date.now()-26*3600e3}))},L)
 await p.goto('http://localhost:5622/');await p.waitForFunction(()=>window.__recent,null,{timeout:15000})
 const o=await p.evaluate(()=>[__recent,window.__most,!!window.__skel]);R.push(o[0]);M.push(o[1]);sk+=o[2];await c.close()}
 console.log(v,'| cache',cache,'|',name,'| recent shelf ms',med(R),'| skeleton',sk+'/'+n)}
srv.close();srv.closeAllConnections()}
await b.close()
