// node drop.mjs [port]: slow 4G; connection dropped at T ms for 6s then restored; what is on screen 45s after restore, after in-app nav, and after reload.
import {chromium} from '@playwright/test'; import fs from 'node:fs'
const base='https://localhost:'+(process.argv[2]||7402),rd=f=>fs.readFileSync(import.meta.dirname+'/'+f,'utf8').trim(),wait=+(process.argv[3]||45000)
const b=await chromium.launch({executablePath:rd('chrome.txt'),args:['--headless=new','--ignore-certificate-errors-spki-list='+rd('spki.txt'),'--use-angle=metal','--enable-gpu']})
const slow={offline:false,latency:150,downloadThroughput:1.6e6/8,uploadThroughput:.75e6/8}
const state=p=>p.evaluate(()=>({react:!!document.querySelector('#main'),room:document.querySelector('.model-view canvas')?.className||null,loading:!!document.querySelector('.model-view[data-loading]'),dead:[...document.images].filter(i=>i.complete&&!i.naturalWidth).length,hidden:[...document.querySelectorAll('.shelf-art img[hidden]')].length,h1:document.querySelector('h1')?.textContent}))
const T=(process.argv[4]||'500,1500,2500,3500,4500,6000').split(',').map(Number)
for(const path of ['/','/room'])for(const at of T){
 const x=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true}),p=await x.newPage(),c=await x.newCDPSession(p);const reqs=[],m=new Map();let ph='load'
 await c.send('Network.enable');
 c.on('Network.requestWillBeSent',e=>{if(/^(data|blob)/.test(e.request.url))return;const r={u:e.request.url,ph,got:0};m.set(e.requestId,r);reqs.push(r)});c.on('Network.dataReceived',e=>{const r=m.get(e.requestId);if(r)r.got+=e.encodedDataLength||0});c.on('Network.loadingFailed',e=>{const r=m.get(e.requestId);if(r)r.err=e.errorText});c.on('Network.loadingFinished',e=>{const r=m.get(e.requestId);if(r)r.ok=1})
 p.goto(base+path).catch(()=>{});await new Promise(r=>setTimeout(r,at));ph='offline';await fetch('http://localhost:7403/cut');await c.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});await p.waitForTimeout(6000)
 ph='restored';await fetch('http://localhost:7403/ok');await c.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});await p.waitForTimeout(wait);const s=await state(p).catch(e=>e.message)
 const lost=reqs.filter(r=>r.err&&!reqs.some(q=>q.u===r.u&&q.ok)).map(r=>r.u.replace(base,'').split('/').pop().split('?')[0].slice(0,32))
 let nav=null,ref=null
 if(s.react){ph='nav';await p.evaluate(()=>document.querySelector('a[href="/projects"]')?.click());await p.waitForTimeout(2500);await p.goBack();await p.waitForTimeout(12000);nav=await state(p)}
 console.log(JSON.stringify({path,at,after:s,afterRestoreReqs:reqs.filter(r=>r.ph==='restored').length,lost:[...new Set(lost)],nav:nav&&{room:nav.room,loading:nav.loading}}));await x.close()}
await b.close()
