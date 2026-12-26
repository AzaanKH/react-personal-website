import {start,browser,cfg,timed,reqs,sleep} from './lib.mjs'
const s=await start(); cfg.rtt=50; const b=await browser(s.port)
await b.page.goto('https://site.test/room#screen'); await sleep(2500); console.log(reqs())
console.log(await b.page.evaluate(()=>[location.href,[...document.querySelectorAll('#main button, #main a')].map(e=>e.textContent.trim().slice(0,30)+'|'+(e.getAttribute('href')??'')+'|'+e.className.slice(0,20)).slice(0,50)]))
await b.page.screenshot({path:'probe.png'}); await b.close(); s.stop(); process.exit()
