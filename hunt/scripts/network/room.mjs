// node room.mjs phone|desktop: each Room collection in one visit, then every object card by hash; bytes per step
import {chromium,devices} from '@playwright/test'; import fs from 'node:fs'
const kind=process.argv[2],base='https://localhost:'+(process.argv[3]||7401),rd=f=>fs.readFileSync(import.meta.dirname+'/'+f,'utf8').trim()
const b=await chromium.launch({executablePath:rd('chrome.txt'),args:['--headless=new','--ignore-certificate-errors-spki-list='+rd('spki.txt'),'--use-angle=metal','--enable-gpu']})
const x=await b.newContext(kind==='phone'?{...devices['iPhone 14'],defaultBrowserType:undefined}:{viewport:{width:1440,height:900},deviceScaleFactor:2}),p=await x.newPage(),c=await x.newCDPSession(p)
await c.send('Network.enable');const all=[],m=new Map();let step='map'
c.on('Network.requestWillBeSent',e=>{if(/^(data|blob):/.test(e.request.url))return;const r={u:e.request.url,step,n:0,pr:e.request.initialPriority,mode:e.type};m.set(e.requestId,r);all.push(r)})
c.on('Network.responseReceived',e=>{const r=m.get(e.requestId);if(r){r.st=e.response.status;r.disk=e.response.fromDiskCache;r.cc=e.response.headers['cache-control'];r.acao=e.response.headers['access-control-allow-origin']}})
c.on('Network.requestServedFromCache',e=>{const r=m.get(e.requestId);if(r)r.mem=1})
c.on('Network.loadingFinished',e=>{const r=m.get(e.requestId);if(r)r.n=e.encodedDataLength});c.on('Network.loadingFailed',e=>{const r=m.get(e.requestId);if(r)r.err=e.errorText+(e.blockedReason||'')})
await p.goto(base+'/room');await p.waitForTimeout(7000)
const dims=new Map()
const go=async(h,w=1500)=>{step=h;await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(w)
 await p.evaluate(async()=>{for(const el of [document.querySelector('#main'),...document.querySelectorAll('dialog, .room-dialog-inner')])if(el)for(let y=0;y<el.scrollHeight;y+=innerHeight*.7){el.scrollTo(0,y);await new Promise(r=>setTimeout(r,120))}});await p.waitForTimeout(700)
 for(const i of await p.evaluate(()=>[...document.images].filter(i=>i.naturalWidth&&i.clientWidth).map(i=>[i.currentSrc,i.naturalWidth,i.naturalHeight,Math.round(i.clientWidth*devicePixelRatio),Math.round(i.clientHeight*devicePixelRatio)])))if(!(dims.get(i[0])?.[3]>=i[3]))dims.set(i[0],i)}
const areas=['view-screen','movies','shows','anime','football','view-shelf','shelf-games','shelf-movies','shelf-keepsakes','view-desk','gaming','desk-projects','view-window']
const cards=['pc','keyboard','controller','headset','minion-duo','minions','helmet','cap','smg2','sdi-1','ddia','batman-begins','xbox360','ps4','ps5','switch','wii','wiiu','ds','elden-ring']
for(const a of areas)await go(a)
if(kind==='x')0
for(const a of ['movies','shows','anime','gaming']){await go(a,900);step=a+'+all';await p.evaluate(()=>{for(const b of document.querySelectorAll('button[aria-expanded=false]'))if(/show all/i.test(b.textContent))b.click()});await p.waitForTimeout(600);await p.evaluate(async()=>{const el=document.querySelector('#main');for(let y=0;y<el.scrollHeight;y+=innerHeight*.6){el.scrollTo(0,y);await new Promise(r=>setTimeout(r,200))}});await p.waitForTimeout(1500)
 for(const i of await p.evaluate(()=>[...document.images].filter(i=>i.naturalWidth&&i.clientWidth).map(i=>[i.currentSrc,i.naturalWidth,i.naturalHeight,Math.round(i.clientWidth*devicePixelRatio),Math.round(i.clientHeight*devicePixelRatio)])))dims.set(i[0],i)}
for(const a of cards){await go('view-screen',300);await go(a,2500);await p.keyboard.press('Escape');await p.waitForTimeout(400)}
await go('view-window');
for(const s of [...new Set(all.map(r=>r.step))]){const q=all.filter(r=>r.step===s);console.log(`\n# ${kind} ${s}: ${q.length} req ${(q.reduce((a,r)=>a+r.n,0)/1024).toFixed(0)}KB`)
 if(s!=='map')for(const r of q.sort((a,b)=>b.n-a.n).slice(0,8)){const d=dims.get(r.u);console.log(`  ${(r.n/1024).toFixed(1)}KB ${r.pr} ${r.st??r.err}${r.disk?' disk':''}${r.mem?' mem':''} ${r.u.replace(base,'').slice(0,100)} ${d?d.slice(1).join(' '):''}`)}}
const by={};for(const r of all)if(r.n>300){(by[r.u]??=[]).push(r)}
console.log('\nDOWNLOADED TWICE+');for(const [u,q] of Object.entries(by))if(q.length>1)console.log(q.length,(q.reduce((a,r)=>a+r.n,0)/1024).toFixed(0)+'KB',u.replace(base,''),q.map(r=>r.step).join(','),'cc='+q[0].cc,'acao='+q.map(r=>r.acao))
console.log('TOTAL',(all.reduce((a,r)=>a+r.n,0)/1024).toFixed(0),'KB',all.length);const h={};for(const r of all){const k=new URL(r.u).host;(h[k]??=[0,0]);h[k][0]++;h[k][1]+=r.n/1024|0};console.log(h);console.log('errors',all.filter(r=>r.st>=400||r.err).map(r=>[r.st??r.err,r.u.slice(0,120)]))
await b.close()
