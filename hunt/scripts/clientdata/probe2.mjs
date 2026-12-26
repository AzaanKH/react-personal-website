import {start,browser,cfg,timed,reqs,sleep} from './lib.mjs'
const s=await start(); cfg.rtt=300; const b=await browser(s.port)
await b.page.goto('https://site.test/room#screen'); await sleep(6000); cfg.log.length=0; const t0=Date.now()
console.log(await timed(b.page,{sel:'.shelf-filters button',text:'fantasy football'},{score:'.fantasy-score'})); await sleep(1500)
console.log(cfg.log.map(l=>l.name+' '+(l.t-t0)).join(', '))
console.log(await b.page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('sleeper.app')).map(e=>[e.name.slice(24,90).replace(/\d{12,}/g,'ID'),Math.round(e.startTime),Math.round(e.duration),e.transferSize].join(' ')).join('\n')))
await b.close(); s.stop(); process.exit()
