// Score on the server = seconds since start. Shows how old the score on screen is, over real polls.
import {start,browser,cfg,timed,sleep,rec} from './lib.mjs'
const s=await start(); cfg.rtt=50; const T0=Date.now()
const L=rec('leagues'),me=rec('rosters').find(r=>r.owner_id==='REDACTED').roster_id
Object.defineProperty(cfg.data,'matchups_16',{enumerable:true,get(){const m=rec('matchups_16');const e=m.find(x=>x.roster_id===me);e.matchup_id??=99;e.points=(Date.now()-T0)/1000;return m}})
const b=await browser(s.port); await b.page.goto('https://site.test/room#screen'); await sleep(2500)
await timed(b.page,{sel:'.shelf-filters button',text:'fantasy football'},{score:'.fantasy-score'})
let last;const end=Date.now()+(+process.env.SECS||760)*1000
while(Date.now()<end){const [v,u]=await b.page.evaluate(()=>[document.querySelector('.fantasy-score .tabular-nums')?.textContent,document.querySelector('#football [role=status]')?.textContent]);if(v!==last){const now=(Date.now()-T0)/1000;if(last)console.log(`t=${now.toFixed(0)}s just before: score age ${(now-last).toFixed(0)}s`);console.log(`t=${now.toFixed(0)}s new score on screen is ${(now-v).toFixed(0)}s old, label "${u}"`);last=v}await sleep(500)}
await b.close();s.stop();process.exit()
