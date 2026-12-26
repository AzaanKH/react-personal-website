import {chromium} from '@playwright/test'; import fs from 'node:fs'
const rd=f=>fs.readFileSync(import.meta.dirname+'/'+f,'utf8').trim()
export const HOSTS=['images.igdb.com','shared.akamai.steamstatic.com','image.tmdb.org','avatars.steamstatic.com']
export const launch=port=>chromium.launch({executablePath:rd('chrome.txt'),args:['--headless=new','--ignore-certificate-errors-spki-list='+rd('spki.txt'),'--use-angle=metal','--enable-gpu',
 `--host-resolver-rules=${HOSTS.map(h=>`MAP ${h}:443 127.0.0.1:${port}`).join(',')},MAP sleepercdn.com ~NOTFOUND,MAP api.sleeper.app ~NOTFOUND`]})
export const size=(kind,w)=>kind==='phone'?{viewport:{width:w??390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:w??1440,height:900}}
export async function page(b,kind,dpr,w){const x=await b.newContext({...size(kind,w),deviceScaleFactor:dpr}),p=await x.newPage(),c=await x.newCDPSession(p);await c.send('Network.enable')
 const all=[],m=new Map(),st={step:'load'}
 c.on('Network.requestWillBeSent',e=>{if(/^(data|blob):/.test(e.request.url))return;const r={u:e.request.url,step:st.step,n:0,type:e.type,t0:e.timestamp};m.set(e.requestId,r);all.push(r)})
 c.on('Network.responseReceived',e=>{const r=m.get(e.requestId);if(r){r.st=e.response.status;r.disk=e.response.fromDiskCache;r.img=e.response.mimeType.startsWith('image/')}})
 c.on('Network.requestServedFromCache',e=>{const r=m.get(e.requestId);if(r)r.mem=1})
 c.on('Network.loadingFinished',e=>{const r=m.get(e.requestId);if(r){r.n=e.encodedDataLength;r.t1=e.timestamp}})
 return {x,p,c,all,st}}
export const imgs=p=>p.evaluate(()=>[...document.images].filter(i=>i.naturalWidth&&i.clientWidth).map(i=>{const b=i.getBoundingClientRect();return{u:i.currentSrc.replace(/^.*\/\/[^/]+/,'').slice(-60),cls:i.className.slice(0,20)||i.parentElement.className.slice(0,20),css:+i.clientWidth.toFixed(1),cssh:i.clientHeight,dev:Math.round(i.clientWidth*devicePixelRatio)}}))
