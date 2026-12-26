import {start,browser,cfg,timed,reqs,sleep,med} from './lib.mjs'
const N=+process.env.N||5, RTTS=(process.env.RTTS||'50,300').split(',').map(Number); const only=process.env.ONLY
const s=await start(); const row=(n,o)=>console.log(n.padEnd(34),Object.entries(o).map(([k,v])=>`${k} ${v.some(x=>x==null)?'NEVER('+v.filter(x=>x==null).length+') ':''}${v.every(x=>x==null)?'':med(v.filter(x=>x!=null))}`).join(' | '))
const run=async(name,fn)=>{if(only&&!name.match(only))return;const acc={};let r;for(let i=0;i<N;i++){cfg.fault=()=>null;cfg.data={};cfg.log.length=0;const b=await browser(s.port);try{const o=await fn(b);for(const k in o)(acc[k]??=[]).push(o[k]);r=reqs()}catch(e){console.log(name,e.message.slice(0,300))}finally{await b.close()}}row(`${name} rtt${cfg.rtt}`,acc);if(process.env.REQ)console.log('   ',JSON.stringify(r))}
const FB={sel:'.shelf-filters button',text:'fantasy football'},PC={sel:'.shelf-filters button',text:'PC games'},SET={sel:'.shelf-filters button',text:'Setup'},CON={sel:'.shelf-filters button',text:'Consoles'}
const settle=async p=>{await p.waitForFunction(()=>document.querySelector('.shelf-filters button'));await sleep(1200+6*cfg.rtt)}
for(const rtt of RTTS){cfg.rtt=rtt
 await run('football first open',async({page})=>{await page.goto('https://site.test/room#screen');await settle(page);cfg.log.length=0;const o=await timed(page,FB,{score:'.fantasy-score',weeks:'.season-weeks:not(.season-placeholder .season-weeks)'});await sleep(300);const l=await timed(page,{sel:'.hairline-card button',text:'Show lineups'},{names:'text:QB ·'});return{...o,names:l.names}})
 await run('football deep link',async({page})=>{await page.goto('https://site.test/room#football',{waitUntil:'commit'});return page.evaluate(async()=>{__watch('skeleton','[aria-label="Loading fantasy football"]');__watch('score','.fantasy-score');while(!__seen.score)await new Promise(r=>setTimeout(r,20));return {...__seen}})})
 await run('football 2nd open <3min',async({page})=>{await page.goto('https://site.test/room#screen');await settle(page);await timed(page,FB,{weeks:'.season-weeks:not(.season-placeholder .season-weeks)'});await sleep(500);await timed(page,CON,{x:'text:Xbox 360'});cfg.log.length=0;return timed(page,FB,{score:'.fantasy-score'})})
 await run('PC games first open (from desk)',async({page})=>{await page.goto('https://site.test/room#view-desk');await settle(page);cfg.log.length=0;return timed(page,PC,{recent:'text:Last two weeks',most:'text:All time on Steam'})})
 await run('PC games again, profile expired',async({page})=>{await page.goto('https://site.test/room#view-desk');await settle(page);await timed(page,PC,{most:'text:All time on Steam'});await sleep(300);await timed(page,SET,{x:'text:Projects on the left monitor'});
   // 61s passes: only the profile entry ages out (browser HTTP cache emptied of it by a CDP cache clear would also drop games, so use a server miss via short max-age)
   await page.evaluate(()=>{const k='steam_cache_profile',v=JSON.parse(localStorage[k]);v.timestamp-=61e3;localStorage[k]=JSON.stringify(v)});cfg.log.length=0;return timed(page,PC,{recent:'text:Last two weeks',most:'text:All time on Steam'})})
}
s.stop();process.exit()
