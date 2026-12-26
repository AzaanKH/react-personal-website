// One endpoint of the first visit hangs once (then the server is fine): when does the score come?
import {start,browser,cfg,timed,sleep} from './lib.mjs'
const s=await start(); cfg.rtt=50
await Promise.all((process.env.EP||'leagues,matchups_16,offline').split(',').map(async ep=>{}))
for(const ep of (process.env.EP||'leagues').split(',')){let hit=0;cfg.fault=n=>n===ep&&!hit++?'hang':null
 const b=await browser(s.port);await b.page.goto('https://site.test/room#screen');await sleep(2500);hit=0
 const o=await timed(b.page,{sel:'.shelf-filters button',text:'fantasy football'},{score:'.fantasy-score'},400000);console.log('hang once:',ep,'score after ms',Math.round(o.score));await b.close()}
s.stop();process.exit()
