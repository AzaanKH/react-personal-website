import {fork} from 'node:child_process'; import zlib from 'node:zlib'
import {handleSteamRequest} from './lib/steam.js'
const fi=(u,o)=>fetch(String(u).replace('https://api.steampowered.com','http://127.0.0.1:5611'),o)
const med=a=>a.sort((x,y)=>x-y)[a.length>>1]
const go=async e=>{const t=performance.now();const r=await handleSteamRequest(new Request('http://x/api/steam?endpoint='+e),{apiKey:'k',steamId:'1',fetchImpl:fi});const b=await r.text();return{ms:performance.now()-t,st:r.status,b}}
for(const [N,GLAT,ART,label] of [[67,80,80,'today'],[1000,80,80,''],[3000,80,80,''],[10000,80,80,''],[67,4000,80,'games slow 4s'],[67,30000,80,'games hangs'],[67,80,30000,'art hangs']]){
 const p=fork('upstream.js',{env:{...process.env,N,GLAT,ART}});await new Promise(r=>p.once('message',r))
 console.error=()=>{}
 const runs=[];let last;const n=GLAT>1000||ART>1000?1:7;await go('recent')
 await(await fetch('http://127.0.0.1:5611/calls')).text()
 for(let i=0;i<n;i++){last=await go('games');runs.push(last.ms)}
 const calls=await(await fetch('http://127.0.0.1:5611/calls')).json()
 const j=JSON.parse(last.b);let trimmed='-'
 if(j.response){const top=j.response.games.filter(g=>g.playtime_forever>0).sort((a,b)=>b.playtime_forever-a.playtime_forever).slice(0,12).map(({appid,name,playtime_forever,art})=>({appid,name,playtime_forever,art}));const s=JSON.stringify({response:{games:top}});trimmed=`${s.length}/${zlib.gzipSync(s).length}gz`}
 const rec=await go('recent')
 console.log(label,`N=${N} status ${last.st} median ${med(runs).toFixed(0)}ms range ${Math.min(...runs).toFixed(0)}-${Math.max(...runs).toFixed(0)} n=${n} body ${last.b.length}/${zlib.gzipSync(last.b).length}gz trimmed ${trimmed} artcalls/req ${(calls.GetItems||0)/n} | recent alone ${rec.ms.toFixed(0)}ms`)
 p.kill()}
