// After each change, at rest: is the final pass alone still what a full draw gives?
import {launch,open} from './lib.mjs'
const b=await launch('metal')
const cmp=p=>p.evaluate(()=>{const R=window.__room;if(!R)return 'no room';const g=R.renderer.getContext(),W=g.drawingBufferWidth,H=g.drawingBufferHeight
  const grab=f=>{const r=f();const a=new Uint8Array(W*H*4);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,a);return [a,r]}
  const now=performance.now,t=performance.now();performance.now=()=>t
  let ok,fast=[];const live=R.looks.lively,scenic=R.looks.scenic
  if(live&&scenic)[fast,ok]=grab(()=>R.looks.breathe());const [full]=grab(()=>R.draw());performance.now=now
  let d=0,sum=0;for(let i=0;i<full.length;i++){if(ok&&full[i]!==fast[i])d++;sum=(sum*31+full[i])|0}
  return {live,scenic,breathed:ok,differ:ok?d:'n/a',hash:sum,size:W+'x'+H,looping:!!R.idle}})
const w=ms=>new Promise(r=>setTimeout(r,ms))
const ONLY=process.argv[2]?.split(',')
const run=async(name,opts,steps)=>{if(ONLY&&!ONLY.includes(name))return;const p=await open(b,{url:'/room?look=anime&sky=clear',...opts});p.setDefaultTimeout(5000);await w(5500)
  const out=[[name+' start',await cmp(p)]]
  for(const [n,f,t=2500] of steps){try{await f(p);await w(t);out.push([name+' > '+n,await cmp(p)])}catch(e){out.push([name+' > '+n,'ERR '+e.message.split('\n')[0]])}}
  for(const o of out)console.log(o[0],JSON.stringify(o[1]));await p.context().close()}
const hash=h=>p=>p.evaluate(h=>{location.hash=h},h)
const go=h=>p=>p.evaluate(h=>{const a=document.querySelector(`a[href="${h}"]`);if(!a)throw Error('no link '+h);a.click()},h)
const pick=id=>async p=>{if(!await p.locator('#look-panel').count())await p.locator('.look-menu>button').click();await p.evaluate(id=>document.querySelector(`#look-panel input[value=${id}]`).click(),id)}
await Promise.all([
 run('theme',{},[['dark',p=>p.evaluate(()=>[...document.querySelectorAll('button')].find(b=>/theme/i.test(b.getAttribute('aria-label')??'')).click())],['next theme',p=>p.evaluate(()=>[...document.querySelectorAll('button')].find(b=>/theme|mode/i.test(b.getAttribute('aria-label')??'')).click())]]),
 run('resize',{},[['narrower',p=>p.setViewportSize({width:1150,height:800})],['dpr 2',p=>p.cdp.send('Emulation.setDeviceMetricsOverride',{width:1150,height:800,deviceScaleFactor:2,mobile:false})],['dpr 2 + size',p=>p.cdp.send('Emulation.setDeviceMetricsOverride',{width:1200,height:820,deviceScaleFactor:2,mobile:false})]]),
 run('closeups',{},[['shelf',hash('view-shelf')],['object card',hash('ddia')],['card closed',p=>p.keyboard.press('Escape')],['back out',hash('')],['football',hash('football'),4000],['out',hash('')]]),
 run('demo',{},[['desk',hash('view-desk')],['first project',p=>p.evaluate(()=>{const e=[...document.querySelectorAll('.room-page a, .room-page button')].find(e=>/draft|coffee|notch/i.test(e.textContent));if(!e)throw Error('no project');e.click()}),6000],['out',hash('')]]),
 run('looks',{},[['pixel',pick('pixel')],['anime',pick('anime')],['clay',pick('clay')],['anime again',pick('anime')],['scenery off',p=>p.evaluate(()=>document.querySelector('.look-moving input').click())],['on',p=>p.evaluate(()=>document.querySelector('.look-moving input').click())]]),
 run('handover',{},[['home',go('/')],['home after 5s',async()=>{},4000],['room',go('/room'),4500]]),
 run('direct',{},[['mark an object',p=>p.locator('.model-view [data-wall=shelf]').first().hover()],['drag',async p=>{const c=await p.locator('.model-view canvas').boundingBox();const x=c.x+c.width/2,y=c.y+c.height*.85;await p.mouse.move(x,y);await p.mouse.down();for(let i=0;i<12;i++){await p.mouse.move(x+i*15,y);await w(20)}await p.mouse.up()}]]),
 run('late',{url:'/room?look=anime',before:async p=>{await p.route('**/.netlify/functions/weather',async r=>{const a=await r.fetch(),j=await a.json();Object.assign(j,{condition:"Snow",icon:"snow",text:"Snow"});await w(6500);await r.fulfill({json:j}).catch(()=>{})});await p.route('**/room/**',async r=>{await w(6500);await r.continue().catch(()=>{})})}},[['snow and models arrive',async()=>{},5000]]),
 run('lost',{},[['lost',p=>p.evaluate(()=>{window.__x=window.__room.renderer.getContext().getExtension('WEBGL_lose_context');window.__x.loseContext()}),800],['restored',async p=>{await p.evaluate(()=>window.__x.restoreContext());await w(500);console.log('page shows',await p.evaluate(()=>({poster:!!document.querySelector('.model-poster'),canvas:document.querySelector('.model-canvas canvas')?.className,shown:getComputedStyle(document.querySelector('.model-canvas canvas')).opacity})))}]]),
 run('phone',{phone:true},[['landscape',p=>p.setViewportSize({width:839,height:412})],['upright',p=>p.setViewportSize({width:412,height:839})],['area',hash('view-window')],['map',p=>p.goBack()]]),
])
await b.close()
