// Netlify-like h2 server: brotli, etag/304, netlify.toml headers, recorded live function answers.
// PORT, DIST, REPO (netlify.toml source). Control: GET /__ctl?mode=ok|drop  (drop = destroy sockets)
import http2 from 'node:http2'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto'
const REPO=process.env.REPO||process.cwd()
const DIST=process.env.DIST||REPO+'/dist', PORT=+(process.env.PORT||7401), HERE=import.meta.dirname
const {readNetlifyToml,matchesPattern}=await import(REPO+'/scripts/lib/netlifyToml.js')
const {redirects,headers}=readNetlifyToml(process.env.TOML||REPO+'/netlify.toml')
const T={'.html':'text/html; charset=UTF-8','.js':'application/javascript; charset=UTF-8','.css':'text/css; charset=UTF-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.woff2':'font/woff2','.mp4':'video/mp4','.webmanifest':'application/manifest+json','.xml':'application/xml','.pdf':'application/pdf','.txt':'text/plain'}
const comp=/\.(html|js|css|svg|xml|txt|webmanifest|pdf)$/, cache=new Map()
const load=f=>{ if(!cache.has(f)){const b=fs.readFileSync(f),c=comp.test(f)&&b.length>1000; cache.set(f,{b:c?zlib.brotliCompressSync(b,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:6}}):b,c,e:'"'+crypto.createHash('md5').update(b).digest('hex')+'"'})} return cache.get(f)}
const ok=f=>f.startsWith(DIST)&&fs.existsSync(f)&&fs.statSync(f).isFile()
const api=(p,q)=>p==='/api/steam'?['steam-'+q.get('endpoint'),{profile:60,recent:600,games:3600,level:86400}[q.get('endpoint')]]:p==='/api/nfl-players'?['nfl',3600]:p==='/api/reading'?['reading',300]:p.endsWith('/weather')?['weather',900]:p==='/api/finishers'?['finishers',0]:null
// Another host's image: fetched once from the real CDN, then replayed from disk. BREAK=<regex> answers 404.
const BREAK=process.env.BREAK&&new RegExp(process.env.BREAK)
async function cdn(host,url,res){
 if(BREAK?.test(host+url)){res.writeHead(404,{'access-control-allow-origin':'*'});return res.end()}
 const f=HERE+'/cdn/'+crypto.createHash('md5').update(host+url).digest('hex')
 if(!fs.existsSync(f)){const r=await fetch('https://'+host+url).catch(()=>null);if(!r?.ok){res.writeHead(r?.status??502,{'access-control-allow-origin':'*'});return res.end()}
  fs.writeFileSync(f,Buffer.from(await r.arrayBuffer()));fs.writeFileSync(f+'.t',r.headers.get('content-type')??'')}
 const b=fs.readFileSync(f);res.writeHead(200,{'content-type':fs.readFileSync(f+'.t','utf8'),'content-length':b.length,'cache-control':'public, max-age=31536000','access-control-allow-origin':'*','timing-allow-origin':'*'});res.end(b)}
export const log=[]; let drop=false
const s=http2.createSecureServer({key:fs.readFileSync(HERE+'/key.pem'),cert:fs.readFileSync(HERE+'/cert.pem'),allowHTTP1:true},async(req,res)=>{
 const host=(req.headers[':authority']??req.headers.host??'').split(':')[0]
 if(host!=='localhost')return cdn(host,req.url,res)
 const u=new URL(req.url,'https://localhost'),p=u.pathname.replace(/\/+$/,'')||'/'
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(503);return res.end()}
 const H={}; for(const r of headers) if(matchesPattern(r.for,p)) Object.assign(H,Object.fromEntries(Object.entries(r.values).map(([k,v])=>[k.toLowerCase(),v])))
 const a=(p.startsWith('/api/')||p.startsWith('/.netlify/'))&&api(p,u.searchParams)
 if(a){let j=JSON.parse(fs.readFileSync(`${HERE}/api/${a[0]}.json`));if(process.env.API_PATCH){const {default:f}=await import(process.env.API_PATCH);j=f(j)}if(j._metadata)j._metadata.timestamp=new Date().toISOString();const b=zlib.gzipSync(JSON.stringify(j));res.writeHead(200,{'content-type':'application/json','content-encoding':'gzip','cache-control':a[1]?`public,max-age=${a[1]}`:'no-store'});return res.end(b)}
 let f=[DIST+p,DIST+p+'.html',DIST+p+'/index.html'].find(ok),st=200
 if(!f){const r=redirects.find(r=>matchesPattern(r.from,p)); if(r&&r.status===200)f=DIST+r.to; else if(r){res.writeHead(r.status??301,{location:r.to});return res.end()} else{f=DIST+'/404.html';st=404}}
 const {b,c,e}=load(f); H['cache-control']??='public,max-age=0,must-revalidate'; H.etag=e
 if(req.headers['if-none-match']===e){res.writeHead(304,H);return res.end()}
 H['content-type']=T[path.extname(f)]??'application/octet-stream'; if(c){H['content-encoding']='br';H.vary='Accept-Encoding'} H['content-length']=b.length
 res.writeHead(st,H); res.end(b)
})
s.on('error',()=>{}); s.listen(PORT,'127.0.0.1',()=>console.log('up',PORT))
