// why is visit 2's first paint later? args: idle-before-visit2(ms) ; new page vs same tab
import {chromium} from '@playwright/test'; import fs from 'node:fs'
const rd=f=>fs.readFileSync(import.meta.dirname+'/'+f,'utf8').trim()
const b=await chromium.launch({executablePath:rd('chrome.txt'),args:['--headless=new','--ignore-certificate-errors-spki-list='+rd('spki.txt'),'--use-angle=metal','--enable-gpu']})
for(const path of ['/','/about'])for(const mode of ['newtab','sametab']){const x=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});let p
 for(const v of [1,2,3]){if(!p||mode==='newtab'){await p?.close();p=await x.newPage();const c=await x.newCDPSession(p);await c.send('Network.enable');await c.send('Network.setBlockedURLs',{urls:['*igdb.com*','*steamstatic.com*']})}else await p.goto('about:blank')
 await p.goto('https://localhost:7402'+path,{waitUntil:'load'});await p.waitForTimeout(v===1?14000:3000)
 const r=await p.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0],f=x=>Math.round(x);return {conn:f(n.connectEnd-n.connectStart),req:f(n.requestStart),ttfb:f(n.responseStart),end:f(n.responseEnd),bytes:n.transferSize,di:f(n.domInteractive),fcp:f(performance.getEntriesByName('first-contentful-paint')[0]?.startTime??-1),res:performance.getEntriesByType('resource').filter(r=>/assets|fonts/.test(r.name)).map(r=>[r.name.split('/').pop().slice(0,16),f(r.startTime),f(r.responseEnd),r.transferSize]).sort((a,b)=>b[2]-a[2]).slice(0,3)}})
 console.log(path,mode,'v'+v,JSON.stringify(r))}await x.close()}
await b.close()
