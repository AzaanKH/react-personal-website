// after a cut at T: which wanted resources never arrived by 40s after restore; then in-app nav away+back: still missing? (chromium)
import {chromium} from '@playwright/test'; import fs from 'node:fs'
const [port,path,ats]=process.argv.slice(2),rd=f=>fs.readFileSync(import.meta.dirname+'/'+f,'utf8').trim()
const b=await chromium.launch({executablePath:rd('chrome.txt'),args:['--headless=new','--ignore-certificate-errors-spki-list='+rd('spki.txt'),'--use-angle=metal','--enable-gpu']})
for(const at of ats.split(',').map(Number)){const x=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}),p=await x.newPage(),want=new Map()
 p.on('request',r=>{const u=r.url();if(!/^(data|blob)/.test(u)&&!want.has(u))want.set(u,0)});p.on('requestfinished',async r=>{want.set(r.url(),1)})
 p.goto(`https://localhost:${port}${path}`).catch(()=>{});await new Promise(r=>setTimeout(r,at));await x.setOffline(true);await fetch(`http://localhost:${+port+1}/cut`);await p.waitForTimeout(6000);await fetch(`http://localhost:${+port+1}/ok`);await x.setOffline(false);await p.waitForTimeout(25000)
 const miss=()=>[...want].filter(([u,o])=>!o).map(([u])=>u.split('?')[0].split('/').slice(-2).join('/').slice(-38));const m1=miss();await p.evaluate(()=>document.querySelector('a[href="/projects"]')?.click());await p.waitForTimeout(3000);await p.goBack();await p.waitForTimeout(8000)
 console.log(port,path,at,'missing 25s after restore:',m1.length,m1.join(' '),'| after leaving+returning:',miss().length);await x.close()}
await b.close()
