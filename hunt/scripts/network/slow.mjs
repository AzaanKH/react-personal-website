// Home and Room on slow 3G (400 kbps, 400 ms RTT, h2+br), N runs: FCP, app start, room ready; then second visit bytes + times
import {chromium} from '@playwright/test'; import fs from 'node:fs'
const rd=f=>fs.readFileSync(import.meta.dirname+'/'+f,'utf8').trim(),N=+process.argv[3]
const b=await chromium.launch({executablePath:rd('chrome.txt'),args:['--headless=new','--ignore-certificate-errors-spki-list='+rd('spki.txt'),'--use-angle=metal','--enable-gpu']})
for(let i=0;i<N;i++){const x=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});const o=[]
 for(const v of [1,2]){const p=await x.newPage(),c=await x.newCDPSession(p);let n=0,q=0;await c.send('Network.enable');await c.send('Network.setBlockedURLs',{urls:['*igdb.com*','*steamstatic.com*']});c.on('Network.loadingFinished',e=>{n+=e.encodedDataLength;q++})
 const t=Date.now();await p.goto('https://localhost:7402'+process.argv[2],{waitUntil:'commit'});await p.waitForSelector('.model-view canvas.loaded',{timeout:60000,state:'attached'});const room=Date.now()-t
 const fcp=await p.evaluate(()=>performance.getEntriesByName('first-contentful-paint')[0]?.startTime|0);await p.waitForTimeout(v===1?9000:3000);o.push(`v${v} fcp=${fcp} room=${room} ${(n/1024)|0}KB/${q}req`);await p.close()}
 console.log(process.argv[2],o.join(' | '));await x.close()}
await b.close()
