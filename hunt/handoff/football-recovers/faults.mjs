import {start,browser,cfg,timed,sleep,reqs} from './lib.mjs'
const s=await start(); cfg.rtt=50; const FB={sel:'.shelf-filters button',text:'fantasy football'}
const text=p=>p.evaluate(()=>document.querySelector('#football,#gaming')?.innerText.replace(/\s+/g,' ').slice(0,150))
for(const [ep,f] of [['schedule','hang'],['schedule',500],['schedule','drop'],['matchups_16',429],['matchups_16','drop'],['users',500],['rosters',500],['matchups_7','hang'],['matchups_7',500]]){cfg.fault=()=>null
 const b=await browser(s.port);await b.page.goto('https://site.test/room#screen');await sleep(2500);cfg.fault=n=>n===ep?f:null
 const o=await timed(b.page,FB,{score:'.fantasy-score',weeks:'.season-weeks:not(.season-placeholder .season-weeks)'},7000);console.log(ep,f,JSON.stringify(o),'|',await text(b.page));await b.close()}
for(const [ep,f] of [['steam_games','hang'],['steam_games',500],['steam_profile','hang']]){cfg.fault=()=>null
 const b=await browser(s.port);await b.page.goto('https://site.test/room#view-desk');await sleep(2500);cfg.fault=n=>n===ep?f:null
 const o=await timed(b.page,{sel:'.shelf-filters button',text:'PC games'},{recent:'text:Last two weeks'},13000);console.log(ep,f,JSON.stringify(o),'|',await text(b.page));await b.close()}
{cfg.fault=()=>null;const b=await browser(s.port);await b.page.goto('https://site.test/room#screen');await sleep(2500);cfg.fault=n=>n==='nfl'?'hang':null;await timed(b.page,FB,{score:'.fantasy-score'});const lu={sel:'.hairline-card button',text:'lineups'};await timed(b.page,lu,{n:'text:QB ·'},3000);cfg.fault=()=>null;cfg.log.length=0;await timed(b.page,lu,{n:'text:QB ·'},600);console.log('nfl hang, then reopened with server healthy:',JSON.stringify(await timed(b.page,lu,{n:'text:QB ·'},5000)),reqs());await b.close()}
{const b=await browser(s.port);await b.page.goto('https://site.test/room#screen');await sleep(2500);await b.ctx.setOffline(true);await timed(b.page,FB,{score:'.fantasy-score'},1500);console.log('offline:',await text(b.page));cfg.log.length=0;await b.ctx.setOffline(false);await sleep(20000);console.log('20s after back online:',await text(b.page),reqs());await b.close()}
s.stop();process.exit()
