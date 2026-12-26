import {launch,open,sample} from './lib.mjs'
const b=await launch('metal')
const out=(n,r)=>console.log(n.padEnd(40),`raf/s ${r.raf_s} draws ${r.draws} layouts/s ${r.layouts_s} styles/s ${r.styles_s} timers ${r.timers} fetches ${r.fetches} gbcr ${r.gbcr} main% ${r.main_pct} cpu% ${r.rend_cpu}+${r.gpu_cpu}`)
const anims=p=>p.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').map(a=>(a.animationName||a.constructor.name)+'@'+(a.effect.target?.className?.toString().slice(0,30))+'x'+a.effect.getTiming().iterations).slice(0,6).join(' ; '))
for(const [url,wait] of [['/about',4000],['/projects',4000],['/projects/draft-assistant',4000],['/projects/notchrouter',4000],['/projects/paxos',4000],['/blog',4000],['/blog/how-my-portfolio-became-a-room',4000],['/contact',4000],
 ['/room#view-shelf',6000],['/room#shelf-movies',6000],['/room#all-movies',6000],['/room#shows',6000],['/room#games',6000],['/room#gaming',6000],['/room#football',9000],['/room#ddia',6000],['/room#pc',6000],['/room#minions',6000],['/room#helmet',6000],['/room#headset',6000],['/room#keyboard',6000],['/room#draft-assistant',9000],['/room#notchrouter',9000]]){
  const p=await open(b,{url,count:true});await new Promise(r=>setTimeout(r,wait))
  out(p.url().replace(/.*5\d+/,''),await sample(p,4000));const a=await anims(p);if(a)console.log('     animations:',a)
  const iv=await p.evaluate(()=>window.__S.intervals.join());if(iv)console.log('     intervals ms:',iv)
  await p.context().close()
}
// offscreen, hidden
for(const look of ['anime','pixel']){
  const p=await open(b,{url:'/room',look,count:true,phone:true});await new Promise(r=>setTimeout(r,7000));out(look+' phone map',await sample(p,3000))
  await p.evaluate(()=>scrollTo(0,99999));await new Promise(r=>setTimeout(r,800));out(look+' phone scrolled y='+await p.evaluate(()=>scrollY),await sample(p,3000))
  await p.evaluate(()=>scrollTo(0,0));await p.cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false}).catch(()=>{})
  await p.context().close()
}
await b.close()
