import {launch,page} from './lib.mjs'
const P=+process.argv[2],b=await launch(P)
for(const [k,w] of [['phone',320],['phone',375],['phone',390],['phone',430],['phone',600],['phone',768],['desk',1024],['desk',1440],['desk',2560]]){const {p,x}=await page(b,k,1,w);await p.goto(`https://localhost:${P}/room`);await p.waitForTimeout(2500)
 for(const h of ['shelf-games','gaming','ps4','wii','smg2','tft','game-3681010']){await p.evaluate(h=>location.hash=h,h);await p.waitForTimeout(1300)
  const r=await p.evaluate(()=>{const d=document.querySelector('dialog[open]');return [...(d??document).querySelectorAll('img')].filter(i=>i.clientWidth&&/igdb|steamstatic/.test(i.currentSrc)).map(i=>(d?'card ':'')+(i.closest('.room-game,.shelf-art,.mobile-posters,.room-stage,.desk-activity,li')?.className.split(' ')[0]||'')+' '+i.clientWidth+'x'+i.clientHeight+(i.currentSrc.includes('igdb')?' igdb':' steam')+i.naturalWidth)})
  console.log(k,w,h,[...new Set(r)].join(' | '));await p.keyboard.press('Escape');await p.waitForTimeout(400)}
 await x.close()}
await b.close()
