// node broken.mjs chromium|webkit port tag path at,at..: cut for 6s, restore, wait 20s; screenshot, styled?, live app?, room?, then /projects in-app + screenshot
import pw from '@playwright/test'; import fs from 'node:fs'
const [eng,port,tag,path,ats]=process.argv.slice(2),ctl=+port+1,rd=f=>fs.readFileSync(import.meta.dirname+'/'+f,'utf8').trim(),ch=eng==='chromium'
const b=await pw[eng].launch(ch?{executablePath:rd('chrome.txt'),args:['--headless=new','--ignore-certificate-errors-spki-list='+rd('spki.txt'),'--use-angle=metal','--enable-gpu']}:process.env.WK?{executablePath:process.env.WK}:{})
for(const at of ats.split(',').map(Number)){const x=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,ignoreHTTPSErrors:!ch}),p=await x.newPage();let loads=0;p.on('domcontentloaded',()=>loads++)
 const fails=[];p.on('requestfailed',r=>fails.push(r.url().split('/').pop().slice(0,28)))
 p.goto(`https://localhost:${port}${path}`).catch(()=>{});await new Promise(r=>setTimeout(r,at));await x.setOffline(true);await fetch(`http://localhost:${ctl}/cut`);await p.waitForTimeout(6000);await fetch(`http://localhost:${ctl}/ok`);const t0=Date.now();await x.setOffline(false)
 const st=()=>p.evaluate(()=>({css:!!document.querySelector('body > link[rel=stylesheet]')?.sheet,app:!!document.querySelector('#root > *')&&Object.keys(document.querySelector('#root')).some(k=>k.startsWith('__reactContainer')),room:document.querySelector('.model-view canvas')?.className??null,still:!!document.querySelector('.model-poster'),lamp:!!document.querySelector('.model-view[data-loading]')})).catch(e=>({e:e.message.slice(0,60)}))
 let s,rec=null;while(Date.now()-t0<20000){s=await st();if(s.css&&s.app&&s.room==='loaded'){rec=Date.now()-t0;break}await p.waitForTimeout(250)}
 await p.waitForTimeout(rec==null?0:4000);await p.screenshot({path:`shots/${tag}-${eng}-${path.slice(1)||'home'}-${at}.png`}).catch(()=>{})
 let nav=null;if(s.app){await p.evaluate(()=>document.querySelector('a[href="/projects"]').click());await p.waitForTimeout(2500);nav=await st();await p.screenshot({path:`shots/${tag}-${eng}-${path.slice(1)||'home'}-${at}-nav.png`});await p.goBack();await p.waitForTimeout(6000);nav={cssOnProjects:nav.css,roomOnReturn:(await st()).room}}
 console.log(JSON.stringify({eng,tag,path,at,recoveredMs:rec,loads,...s,nav,fails:fails.length}));await x.close()}
await b.close()
