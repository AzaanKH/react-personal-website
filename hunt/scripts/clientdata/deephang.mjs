import {start,browser,cfg,sleep,med} from './lib.mjs'
const s=await start(); cfg.rtt=50; for(const f of [null,'hang']){const a=[];for(let i=0;i<5;i++){cfg.fault=n=>n==='schedule'?f:null;const b=await browser(s.port);await b.page.goto('https://site.test/room#football',{waitUntil:'commit'});a.push(await b.page.evaluate(async()=>{__watch('s','.fantasy-score');while(!__seen.s)await new Promise(r=>setTimeout(r,20));return __seen.s}));await b.close()}console.log('deep link, schedule',f,med(a))}
s.stop();process.exit()
