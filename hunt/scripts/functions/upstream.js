// Fake Steam + Sleeper. Latency via env: LAT (steam), GLAT (GetOwnedGames), ART (art). Counts calls.
import http from 'node:http'; import fs from 'node:fs'; import zlib from 'node:zlib'
const N=+process.env.N||67, LAT=+process.env.LAT||80, GLAT=+process.env.GLAT||LAT, ART=+process.env.ART||80
const real=JSON.parse(fs.readFileSync('live/api_steam_endpoint_games.json')).response.games
const games=Array.from({length:N},(_,i)=>{const {art,...g}=real[i%real.length];return {...g,appid:1000+i,name:g.name+' '+i,playtime_forever:i%3?i*7:0}})
const file=zlib.gzipSync(fs.readFileSync('dl/players.json'))
let calls={}
const send=(res,ms,b)=>setTimeout(()=>{res.setHeader('content-type','application/json');res.end(typeof b==='string'||Buffer.isBuffer(b)?b:JSON.stringify(b))},ms)
http.createServer((q,res)=>{const u=new URL(q.url,'http://x'); const k=u.pathname.split('/')[2]; calls[k]=(calls[k]||0)+1
 if(u.pathname==='/calls'){res.end(JSON.stringify(calls));calls={};return}
 if(u.pathname.includes('players')){res.setHeader('content-encoding','gzip');return send(res,LAT,file)}
 if(k==='GetItems'){const ids=JSON.parse(u.searchParams.get('input_json')).ids;return send(res,ART,{response:{store_items:ids.map(({appid})=>({appid,assets:{asset_url_format:`steam/apps/${appid}/\${FILENAME}?t=1793054556`,library_capsule:'library_600x900.jpg',header:'header.jpg'}}))}})}
 if(k==='GetOwnedGames')return send(res,GLAT,{response:{game_count:N,games}})
 if(k==='GetRecentlyPlayedGames')return send(res,LAT,{response:{total_count:3,games:games.slice(0,3)}})
 if(k==='GetPlayerSummaries')return send(res,LAT,{response:{players:[{steamid:'1',personastate:0}]}})
 res.statusCode=404;res.end('{}')}).listen(5611,()=>process.send?.('up'))
