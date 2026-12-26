// DIST TOML cuts runs engines paths [outageMs] [drops]: each run gets its own proxy (1.6 Mbps/150 ms); PAR runs at once. JSON lines + a summary.
import {spawn} from 'node:child_process'; import fs from 'node:fs'; import * as pw from '@playwright/test'
const HERE=import.meta.dirname,rd=f=>fs.readFileSync(HERE+'/'+f,'utf8').trim(),sleep=ms=>new Promise(r=>setTimeout(r,ms))
const {DIST,TOML,CUTS='700',N='1',ENG='chromium,webkit',PATHS='/',OUT='6000',DROPS='1',PAR='4',KBPS='1600',RTT='150',WAIT='20000',BASE='7500'}=process.env
const kids=[],kid=(f,a,env={})=>{const c=spawn('node',[f,...a],{cwd:HERE,stdio:'ignore',env:{...process.env,...env}});kids.push(c);return c};process.on('exit',()=>kids.forEach(k=>k.kill()))
const B=+BASE;kid('server.mjs',[],{PORT:B,DIST,TOML,REPO:process.env.REPO});await sleep(700)
const br={};for(const e of ENG.split(','))br[e]=await pw[e].launch(e==='chromium'?{executablePath:rd('chrome.txt'),args:['--headless=new','--ignore-certificate-errors-spki-list='+rd('spki.txt'),'--use-angle=metal','--enable-gpu']}:{})
const jobs=[];for(let i=0;i<+N;i++)for(const at of CUTS.split(',').map(Number))for(const path of PATHS.split(','))for(const eng of ENG.split(','))jobs.push({eng,path,at})
const res=[];async function lane(k){const L=B+10+k*2,C=L+1;kid('cut.mjs',[L,B,C,KBPS,RTT].map(String));await sleep(400);const ctl=m=>fetch(`http://localhost:${C}/${m}`)
 for(let j;(j=jobs.shift());){const ch=j.eng==='chromium',x=await br[j.eng].newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,ignoreHTTPSErrors:!ch}),p=await x.newPage();await ctl('ok')
  let loads=0,reqs=0,errs=[];const want=new Map();p.on('domcontentloaded',()=>loads++);p.on('pageerror',e=>errs.push(e.message.slice(0,80)))
  p.on('request',r=>{reqs++;const u=r.url();if(u.startsWith('https://localhost')&&!u.includes('/api/')&&!u.endsWith('favicon.svg')&&!want.has(u))want.set(u,0)});p.on('requestfinished',r=>want.set(r.url(),1))
  p.goto(`https://localhost:${L}${j.path}`).catch(()=>{});await sleep(j.at);let t0
  for(let d=0;d<+DROPS;d++){if(d)await sleep(2500);await x.setOffline(true);await ctl('cut');await sleep(+OUT);await ctl('ok');t0=Date.now();await x.setOffline(false)}
  const st=()=>p.evaluate(()=>({css:!!document.querySelector('body > link[rel=stylesheet]')?.sheet,app:Object.keys(document.querySelector('#root')??{}).some(k=>k.startsWith('__reactContainer')),room:document.querySelector('.model-view canvas')?.className??null,still:!!document.querySelector('.model-poster')})).catch(e=>({e:e.message.slice(0,60)}))
  let s,rec=null,app=null;while(Date.now()-t0<+WAIT){s=await st();if(s.app&&app==null)app=Date.now()-t0;if(s.css&&s.app&&(s.room==='loaded'||j.path==='/about')){rec=Date.now()-t0;break}await sleep(150)}
  // Then every file the page wanted should arrive too (shelf art, models)
  const miss=()=>[...want].filter(([,o])=>!o).map(([u])=>u.split('/').pop().slice(0,24));let art=null;if(rec!=null)while(Date.now()-t0<+WAIT){await sleep(300);if(!miss().length){art=Date.now()-t0;break}}
  const r={...j,rec,app,art,loads,reqs,...s,miss:miss(),errs};res.push(r);console.log(JSON.stringify(r));await x.close()}}
await Promise.all([...Array(+PAR)].map((_,k)=>lane(k)))
const med=a=>a.sort((x,y)=>x-y)[a.length>>1]
for(const e of ENG.split(','))for(const at of CUTS.split(',').map(Number)){const g=res.filter(r=>r.eng===e&&r.at===at),ok=g.filter(r=>r.rec!=null),t=ok.map(r=>r.rec),a=g.filter(r=>r.art!=null).map(r=>r.art);console.log(`${e} cut ${at}: page+room ${ok.length}/${g.length}`,t.length?`med ${med(t)} (${Math.min(...t)}-${Math.max(...t)})`:'',`| all files ${a.length}/${g.length}`,a.length?`med ${med(a)}`:'',`| loads ${Math.max(...g.map(r=>r.loads))}`)}
process.exit()
