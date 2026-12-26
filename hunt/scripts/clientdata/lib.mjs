import http2 from 'node:http2'; import net from 'node:net'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import {createRequire} from 'node:module'
const H=import.meta.dirname; const R='/Users/azaankhalfe/.t3/worktrees/react-personal-website/t3-0dd353c2-571c1b759b1cd1ef'
const require=createRequire(R+'/package.json'); export const {chromium}=require('@playwright/test')
const {readNetlifyToml,matchesPattern}=await import(R+'/scripts/lib/netlifyToml.js')
const {headers:HD}=readNetlifyToml(R+'/netlify.toml')
export const rec=n=>JSON.parse(fs.readFileSync(`${H}/rec/${n}.json`))
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.avif':'image/avif','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.webmanifest':'application/manifest+json'}
export const cfg={rtt:0,dist:process.env.DIST||H+'/../baseline-dist',fault:()=>null,data:{},log:[],think:{sleeper:40,steam:300,cdn:20}}
const gz=b=>zlib.gzipSync(b)
const cache=new Map()
async function reply(s,h,name,body,extra,think){
  const f=cfg.fault(name); cfg.log.push({t:Date.now(),name,f})
  if(f==='hang')return
  await new Promise(r=>setTimeout(r,typeof f==='object'&&f?.delay||think))
  if(s.destroyed)return
  if(f==='drop'){s.respond({':status':200,'content-type':'application/json','access-control-allow-origin':'*'});s.write('{"a":');setTimeout(()=>s.close(2),20);return}
  if(typeof f==='number'){s.respond({':status':f,'access-control-allow-origin':'*','content-type':'application/json'});return s.end('{}')}
  const b=gz(JSON.stringify(body)); s.respond({':status':200,'content-type':'application/json','content-encoding':'gzip','content-length':b.length,...extra}); s.end(b)
}
function handler(s,h){
  s.on('error',()=>{}); const u=new URL(h[':path'],'https://'+h[':authority']); const p=u.pathname
  if(h[':authority'].startsWith('api.sleeper.app')){
    const m=p.match(/matchups\/(\d+)/); const n=p.startsWith('/schedule')?'schedule':p.includes('/state/')?'state':p.includes('/leagues/')?'leagues':m?'matchups_'+m[1]:p.split('/').at(-1)
    const d=cfg.data[n]??(m?(m[1]==='16'?rec('matchups_16'):rec('matchups_5')):rec(n))
    return reply(s,h,n,d,{'access-control-allow-origin':'*','cache-control':'public, s-maxage=60, stale-while-revalidate=300'},cfg.think.sleeper)
  }
  if(p==='/api/steam'){const e=u.searchParams.get('endpoint');const d=structuredClone(cfg.data['steam_'+e]??rec('steam_'+e));d._metadata={endpoint:e,timestamp:new Date().toISOString()};return reply(s,h,'steam_'+e,d,{'cache-control':`public,max-age=${{profile:0,recent:600,games:3600}[e]}`},cfg.think.steam)}
  if(p==='/api/nfl-players')return reply(s,h,'nfl',cfg.data.nfl??rec('nfl'),{'cache-control':'public,max-age=3600'},cfg.think.cdn)
  if(p==='/api/reading')return reply(s,h,'reading',rec('reading'),{'cache-control':'public,max-age=300'},cfg.think.cdn)
  if(p.endsWith('/weather'))return reply(s,h,'weather',rec('weather'),{'cache-control':'public,max-age=900'},cfg.think.cdn)
  const c=[p,p+'.html',p+'/index.html'].map(x=>path.join(cfg.dist,x)).find(x=>fs.existsSync(x)&&fs.statSync(x).isFile())
  if(!c){s.respond({':status':404});return s.end()}
  const ext=path.extname(c); let b=cache.get(c); if(!b){b=fs.readFileSync(c); if(/html|js|css|svg/.test(ext))b=gz(b); cache.set(c,b)}
  const hd=Object.assign({},...HD.filter(r=>matchesPattern(r.for,p)).map(r=>r.values)); const low=Object.fromEntries(Object.entries(hd).map(([k,v])=>[k.toLowerCase(),v]))
  s.respond({':status':200,'cache-control':'public,max-age=0,must-revalidate',...low,'content-type':T[ext]??'application/octet-stream',...(/html|js|css|svg/.test(ext)?{'content-encoding':'gzip'}:{}),'content-length':b.length}); s.end(b)
}
export async function start(){
  const srv=http2.createSecureServer({key:fs.readFileSync(H+'/key.pem'),cert:fs.readFileSync(H+'/cert.pem')}); srv.on('stream',handler);srv.on('sessionError',()=>{}); await new Promise(r=>srv.listen(0,'127.0.0.1',r))
  // delay proxy: extra RTT at connect (TCP handshake), RTT/2 each way per chunk
  const px=net.createServer(c=>{const o=net.connect(srv.address().port,'127.0.0.1');const born=Date.now();const rtt=cfg.rtt;c.setNoDelay();o.setNoDelay()
    c.on('data',d=>setTimeout(()=>o.destroyed||o.write(d),rtt/2+Math.max(0,born+rtt-Date.now())))
    o.on('data',d=>setTimeout(()=>c.destroyed||c.write(d),rtt/2)); for(const [a,b] of [[c,o],[o,c]]){a.on('error',()=>{});a.on('close',()=>setTimeout(()=>b.destroy(),rtt))}})
  await new Promise(r=>px.listen(0,'127.0.0.1',r)); return {port:px.address().port,stop(){px.close();srv.close()}}
}
let n=0
export async function browser(port,{gpu=false,state}={}){
  const dir=`${H}/prof/${process.pid}-${n++}`; const ctx=await chromium.launchPersistentContext(dir,{executablePath:process.env.HOME+'/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',viewport:{width:1280,height:800},args:[`--ignore-certificate-errors-spki-list=${fs.readFileSync(H+'/spki.txt','utf8').trim()}`,`--host-resolver-rules=MAP site.test:443 127.0.0.1:${port},MAP api.sleeper.app:443 127.0.0.1:${port},MAP * ~NOTFOUND`,'--disable-features=HttpsUpgrades',...(gpu?['--use-angle=metal','--enable-gpu']:['--disable-3d-apis'])]})
  await ctx.addInitScript(()=>{window.__seen={};window.__watch=(k,sel)=>{delete __seen[k];const f=()=>{if(sel.startsWith('text:')?document.querySelector('#main')?.textContent.includes(sel.slice(5)):document.querySelector(sel)){__seen[k]=performance.now()}else requestAnimationFrame(f)};f()}})
  const page=ctx.pages()[0]??await ctx.newPage(); page.on('pageerror',e=>console.log('PAGEERR',e.message)); return {ctx,page,async close(){await ctx.close();fs.rmSync(dir,{recursive:true,force:true})}}
}
export const med=a=>{const s=[...a].sort((x,y)=>x-y);return `${Math.round(s[s.length>>1])} (${Math.round(s[0])}–${Math.round(s.at(-1))}) n=${s.length}`}
export const reqs=()=>{const c={};for(const l of cfg.log)c[l.name]=(c[l.name]??0)+1;return c}
export const sleep=ms=>new Promise(r=>setTimeout(r,ms))
// click a button/link and time selectors from the click
export async function timed(page,clickSel,watch,timeout=15000){
  return page.evaluate(async([c,w,to])=>{const el=[...document.querySelectorAll(c.sel)].find(e=>!c.text||new RegExp(c.text,'i').test(e.textContent));if(!el)throw new Error('no '+JSON.stringify(c)+' in '+document.querySelector('#main')?.innerText.slice(0,400));for(const [k,s] of Object.entries(w))__watch(k,s);const t=performance.now();el.click();const out={};while(performance.now()-t<to){if(Object.keys(w).every(k=>__seen[k]))break;await new Promise(r=>setTimeout(r,20))}for(const k in w)out[k]=__seen[k]?__seen[k]-t:null;return out},[clickSel,watch,timeout])
}
