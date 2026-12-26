import fs from 'node:fs';import {trimPlayers} from './lib/nflPlayers.js'
const buf=fs.readFileSync('dl/players.json');const P=[],T=[];let t
for(let i=0;i<7;i++){let a=performance.now();const o=await new Response(buf).json();let b=performance.now();t=trimPlayers(o);const s=JSON.stringify(t);let c=performance.now();P.push(b-a);T.push(c-b);if(i==0)console.log('first parse',(b-a).toFixed(0),'rss MB',(process.memoryUsage().rss/1e6).toFixed(0),'players',Object.keys(t).length,'bytes',s.length)}
P.sort((a,b)=>a-b);T.sort((a,b)=>a-b);console.log('parse median',P[3].toFixed(1),P[0].toFixed(1),P[6].toFixed(1),'trim median',T[3].toFixed(1))
