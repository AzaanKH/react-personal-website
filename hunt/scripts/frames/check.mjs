import {launch,open,sample} from './lib.mjs'
const b=await launch('metal')
for(const [look,v,th] of [['anime','',1],['anime','c',1],['anime','bc',1],['anime','',6],['anime','c',6],['anime','bc',6],['pixel','c',1]]){
  const p=await open(b,{url:'/room?v='+v,look,throttle:th,count:true});await new Promise(r=>setTimeout(r,6000))
  const r=await sample(p,4000);console.log(look,'v='+v,'x'+th,'clears/s',(r.clears/r.s).toFixed(1),'draw calls/s',(r.draws/r.s).toFixed(0),'main%',r.main_pct)
  if(v==='bc'&&th===1)console.log('breathe == full draw, bytes differing:',await p.evaluate(()=>{const R=window.__room,r=R.renderer,g=r.getContext(),W=g.drawingBufferWidth,H=g.drawingBufferHeight
    const grab=f=>{f();const a=new Uint8Array(W*H*4);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,a);return a}
    const now=performance.now;const t=performance.now();performance.now=()=>t // freeze the scenery's clock
    const full=grab(()=>R.draw()),full2=grab(()=>R.draw()),fast=grab(()=>R.looks.breathe());performance.now=now
    let d=0,d2=0;for(let i=0;i<full.length;i++){if(full[i]!==fast[i])d++;if(full[i]!==full2[i])d2++}return {vsFull:d,control:d2,of:full.length,nonzero:full.filter(x=>x).length}}))
  await p.context().close()
}
// a minute tick and hidden tab
for(const url of ['/','/room#view-window']){const p=await open(b,{url,look:'clay',count:true});await new Promise(r=>setTimeout(r,14000));const r=await sample(p,63000);console.log(url,'63s at rest: draws',r.draws,'raf',r.raf_s*r.s|0,'timers',r.timers,'fetches',r.fetches,'layouts',(r.layouts_s*r.s).toFixed(0),'main%',r.main_pct);await p.context().close()}
await b.close()
