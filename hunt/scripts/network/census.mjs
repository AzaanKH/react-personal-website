// node census.mjs phone|desktop [port]: every request per page, at rest / scrolled, in one fresh profile each
import {chromium,devices} from '@playwright/test'; import fs from 'node:fs'
const kind=process.argv[2],PORT=process.argv[3]||7401,base='https://localhost:'+PORT,spki=fs.readFileSync(import.meta.dirname+'/spki.txt','utf8').trim()
const only=process.argv[4]
const b=await chromium.launch({executablePath:fs.readFileSync(import.meta.dirname+'/chrome.txt','utf8'),args:['--headless=new','--ignore-certificate-errors-spki-list='+spki,'--use-angle=metal','--enable-gpu']})
export const ctx=async()=>b.newContext(kind==='phone'?{...devices['iPhone 14'],defaultBrowserType:undefined}:{viewport:{width:1440,height:900},deviceScaleFactor:2})
async function watch(p,reqs){const c=await p.context().newCDPSession(p);await c.send('Network.enable');const m=new Map()
 c.on('Network.requestWillBeSent',e=>{const r={u:e.request.url,pr:e.request.initialPriority,t:e.type,ph:watch.phase,n:0,doc:e.documentURL};m.set(e.requestId,r);if(!r.u.startsWith('data:')&&!r.u.startsWith('blob:'))reqs.push(r)})
 c.on('Network.requestServedFromCache',e=>{const r=m.get(e.requestId);if(r)r.mem=1})
 c.on('Network.responseReceived',e=>{const r=m.get(e.requestId);if(r){r.st=e.response.status;r.mime=e.response.mimeType;r.disk=e.response.fromDiskCache;r.cc=e.response.headers['cache-control'];r.acao=e.response.headers['access-control-allow-origin'];r.vary=e.response.headers.vary}})
 c.on('Network.loadingFinished',e=>{const r=m.get(e.requestId);if(r)r.n=e.encodedDataLength});c.on('Network.loadingFailed',e=>{const r=m.get(e.requestId);if(r)r.err=e.errorText});return c}
const imgs=p=>p.evaluate(()=>[...document.images].map(i=>({u:i.currentSrc,nw:i.naturalWidth,nh:i.naturalHeight,w:Math.round(i.clientWidth*devicePixelRatio),h:Math.round(i.clientHeight*devicePixelRatio),lz:i.loading,v:i.getBoundingClientRect().top<innerHeight&&i.getBoundingClientRect().bottom>0})).filter(i=>i.nw))
const scroll=p=>p.evaluate(async()=>{const m=document.querySelector('#main');for(let y=0;y<=m.scrollHeight;y+=innerHeight*.7){m.scrollTo(0,y);await new Promise(r=>setTimeout(r,250))}})
const short=u=>u.replace(base,'').replace(/^https:\/\//,'').slice(0,95)
const sum=a=>(a.reduce((s,r)=>s+r.n,0)/1024).toFixed(0)
const out={}
const pages=['/','/projects','/projects/draft-assistant','/projects/notchrouter','/blog','/blog/how-my-portfolio-became-a-room','/about','/contact','/room']
for(const path of only?[only]:pages){
 const x=await ctx(),p=await x.newPage(),reqs=[];watch.phase='rest';await watch(p,reqs)
 await p.goto(base+path);await p.waitForTimeout(6500);const i1=await imgs(p)
 watch.phase='scroll';await scroll(p);await p.waitForTimeout(1500);const i2=await imgs(p)
 const dims=new Map([...i1,...i2].map(i=>[i.u,i]))
 const rest=reqs.filter(r=>r.ph==='rest'),sc=reqs.filter(r=>r.ph==='scroll')
 console.log(`\n## ${kind} ${path} rest ${rest.length} req ${sum(rest)}KB, +scroll ${sc.length} req ${sum(sc)}KB; 3rd-party ${sum(reqs.filter(r=>!r.u.startsWith(base)))}KB`)
 for(const r of [...reqs].sort((a,b)=>b.n-a.n)){const d=dims.get(r.u);console.log(`${(r.n/1024).toFixed(1).padStart(7)}KB ${r.ph[0]} ${r.pr.padEnd(8)} ${r.st??r.err??'?'}${r.mem?' mem':r.disk?' disk':''} ${short(r.u)}${d?` ${d.nw}x${d.nh}->${d.w}x${d.h}`:''}`)}
 out[path]=reqs.map(r=>({...r,dim:dims.get(r.u)}));await x.close()}
fs.writeFileSync(import.meta.dirname+`/census-${kind}${only?only.replaceAll('/','_'):''}.json`,JSON.stringify(out));await b.close()
