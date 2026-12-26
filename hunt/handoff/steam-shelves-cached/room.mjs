// REPO=<checkout with node_modules> LIVE=<folder of captured bodies> OUT=<folder for screenshots> \
//   node room.mjs <port> <label> [regex of scenario names]      WHY=1 lists each layout shift
// Drives the real built /room. <port> must already serve the build (scripts/serve-dist.js).
// LIVE holds one GET each of the live site's /api/steam: api_steam_endpoint_profile.json,
// api_steam_endpoint_recent_count_10.json, api_steam_endpoint_games.json
import {createRequire} from 'node:module';import fs from 'node:fs'
const {chromium}=createRequire(process.env.REPO+'/x.js')('@playwright/test')
const [,,port,label,filter='']=process.argv
const H=process.env.LIVE
const L={};for(const e of ['profile','recent','games'])L[e]=JSON.parse(fs.readFileSync(`${H}/api_steam_endpoint_${e}${e==='recent'?'_count_10':''}.json`,'utf8'))
const clone=structuredClone
const med=a=>{a=a.map(x=>x??Infinity).sort((x,y)=>x-y);const f=x=>x===Infinity?'never':x.toFixed(0);return `${f(a[a.length>>1])} [${f(a[0])}-${f(a.at(-1))}]`}
const miss={profile:330,recent:550,games:720}
const playing=()=>{const d=clone(L);Object.assign(d.profile.response.players[0],{gameid:'3681010',gameextrainfo:'Nioh 3'});return d}
const S=[
 {n:'returning, click path',cache:26,path:'click'},{n:'first, click path',path:'click'},
 {n:'returning, direct link',cache:26,path:'direct'},{n:'first, direct link',path:'direct'},
 {n:'returning, direct, library hangs 8s',cache:26,path:'direct',lat:{games:8330},fail:['games'],hang:1},
 {n:'first, direct, library hangs 8s',path:'direct',lat:{games:8330},fail:['games'],hang:1},
 {n:'returning, direct, slow 1000ms RTT',cache:26,path:'direct',lat:{profile:1330,recent:1550,games:1720}},
 {n:'returning, direct, profile last & playing',cache:26,path:'direct',lat:{profile:1500},data:playing()},
 {n:'returning, direct, phone',cache:26,path:'direct',phone:1},{n:'first, direct, phone',path:'direct',phone:1},
].filter(s=>new RegExp(filter).test(s.n))
const b=await chromium.launch({args:['--use-angle=metal','--enable-gpu']})
{const p=await b.newPage();console.log(label,'renderer',await p.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl');const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)}));await p.close()}
for(const s of S){const R=[],M=[],C=[],N=5;let sk=0;const lat={...miss,...s.lat},data=s.data??L;let why=''
 for(let i=0;i<N;i++){const c=await b.newContext(s.phone?{viewport:{width:412,height:839},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1440,height:900}});const p=await c.newPage()
  await p.route(/^https:/,r=>r.fulfill({status:r.request().resourceType()==='image'?404:503,body:''}))
  let left=3,fin;const done=new Promise(z=>{fin=z});await p.route('**/api/steam**',async r=>{const e=new URL(r.request().url()).searchParams.get('endpoint');await new Promise(z=>setTimeout(z,lat[e]));const bad=s.fail?.includes(e);const d=clone(data[e]);d._metadata.timestamp=new Date().toISOString();await r.fulfill({status:bad?504:200,contentType:'application/json',body:bad?'{"error":"Steam API timed out"}':JSON.stringify(d)}).then(()=>{if(e==='games')left=0;if(left===0)setTimeout(fin,s.lat?.profile>lat.games?s.lat.profile:0)}).catch(()=>{})})
  await p.addInitScript(({L,age})=>{
   if(age)for(const e in L)localStorage.setItem('steam_cache_'+e,JSON.stringify({data:L[e],timestamp:Date.now()-age*3600e3}))
   window.__sh=[];new PerformanceObserver(l=>{for(const e of l.getEntries())__sh.push({t:e.startTime,v:e.value,i:e.hadRecentInput,s:(e.sources||[]).map(x=>(x.node?.className||x.node?.nodeName||'?')+` ${x.previousRect.y|0}>${x.currentRect.y|0}`)})}).observe({type:'layout-shift',buffered:true})
   const tick=()=>{const g=document.getElementById('gaming');if(g){window.__g??=performance.now();if(g.querySelector('.animate-pulse'))window.__skel=1
     const seen=t=>[...g.querySelectorAll('h4')].some(h=>h.textContent===t&&h.closest('.mobile-posters')?.querySelector('a'))
     if(!window.__r&&seen('Recently played'))window.__r=performance.now();if(!window.__m&&seen('Most played'))window.__m=performance.now()}requestAnimationFrame(tick)};requestAnimationFrame(tick)
  },{L:data,age:s.cache??0})
  if(s.path==='click'){await p.goto(`http://127.0.0.1:${port}/room`);await p.locator('#main').waitFor();await p.waitForTimeout(1500)
   await p.evaluate(()=>addEventListener('click',()=>{window.__click=performance.now()},true))
   await p.locator('[data-view=desk]').first().click();await p.getByRole('button',{name:'PC games',exact:true}).click()
  }else await p.goto(`http://127.0.0.1:${port}/room#gaming`)
  await p.waitForFunction(()=>window.__r,null,{timeout:20000});await Promise.race([done,p.waitForTimeout(10000)]);await p.waitForTimeout(600)
  const o=await p.evaluate(()=>{const t0=window.__click??__g;const sh=__sh.filter(x=>x.t>__g);return{r:__r-t0,m:window.__m?__m-t0:null,sk:window.__skel,c:sh.reduce((a,x)=>a+x.v,0),w:sh.map(x=>`${x.v.toFixed(3)}@${(x.t-__g)|0}${x.i?'(input)':''} ${x.s.join('; ')}`)}})
  R.push(o.r);M.push(o.m);C.push(o.c);sk+=o.sk?1:0;why=o.w;if(i===0)await p.screenshot({path:`${process.env.OUT}/${label}-${s.n.replace(/\W+/g,'_')}.png`});await c.close()}
 console.log(`${label} | ${s.n} | N=${N} | recent ${med(R)} | most ${med(M)} | skeleton ${sk}/${N} | shift sum ${Math.min(...C).toFixed(3)}-${Math.max(...C).toFixed(3)}`);if(process.env.WHY)console.log('   ',why.join('\n    '))}
await b.close()
