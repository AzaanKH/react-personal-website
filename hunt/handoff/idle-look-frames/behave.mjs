import {launch,open} from './lib.mjs'
const b=await launch('metal');const w=ms=>new Promise(r=>setTimeout(r,ms))
const pre=()=>{ // counts drawn frames; can hold rAF (hidden tab), cap it at 30 Hz, stall a frame
  const X=window.__X={frames:0,calls:0,held:null,half:false,times:[]};let last=-1
  const raf=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=f=>raf(function go(t){if(X.held)return X.held.push(()=>raf(go));if(X.half&&Math.floor(t/33.34)===Math.floor((t-16.67)/33.34))return raf(go);return f(t)})
  for(const n of ['drawArrays','drawElements']){const o=WebGL2RenderingContext.prototype[n];WebGL2RenderingContext.prototype[n]=function(...a){const c=document.timeline.currentTime;if(c!==last){last=c;X.frames++;X.times.push(Math.round(c))}X.calls++;return o.apply(this,a)}}}
const rate=async(p,ms=2500)=>{const a=await p.evaluate(()=>[__X.frames,__X.calls]);await w(ms);const c=await p.evaluate(()=>[__X.frames,__X.calls]);return `${((c[0]-a[0])/ms*1000).toFixed(1)} fps, ${((c[1]-a[1])/Math.max(1,c[0]-a[0])).toFixed(0)} calls/frame`}
const page=(url,o={})=>open(b,{url,...o,before:p=>p.addInitScript(pre)})
const L=(...a)=>console.log(...a)
await Promise.all([
 (async()=>{for(const look of ['anime','pixel']){const p=await page('/room?look='+look);await w(6000);L(look,'rest',await rate(p))
   await p.evaluate(()=>{const e=performance.now()+800;while(performance.now()<e);});L(look,'after one 800 ms stall',await rate(p))
   await p.evaluate(()=>{__X.held=[]});await w(6000);await p.evaluate(()=>{const h=__X.held;__X.held=null;h.forEach(f=>f())});L(look,'after 6 s with no frames (hidden)',await rate(p))
   await p.evaluate(()=>{__X.half=true});await w(300);L(look,'30 Hz display',await rate(p,4000));await p.evaluate(()=>{__X.half=false})}})(),
 (async()=>{const p=await page('/room?look=anime',{phone:true});await w(6000);L('phone rest',await rate(p));await p.evaluate(()=>{const m=document.querySelector('#main');m.scrollTop=99999;scrollTo(0,99999)});await w(600);L('phone scrolled off',await rate(p));await p.evaluate(()=>{const m=document.querySelector('#main');m.scrollTop=0;scrollTo(0,0)});await w(600);L('phone back',await rate(p))})(),
 (async()=>{const p=await page('/room?look=anime',{reduced:true});await w(5000);L('reduced motion',await rate(p))})(),
 (async()=>{const p=await page('/room?look=anime');await w(6000);await p.locator('.look-menu>button').click();const s=()=>p.evaluate(()=>document.querySelector('.look-moving input').click());await s();await w(1500);L('switch off',await rate(p));await s();await w(300);L('switch on',await rate(p))})(),
 (async()=>{for(const look of ['anime','pixel']){const p=await page('/?look='+look);const t=await p.evaluate(()=>performance.now());await w(9000);const x=await p.evaluate(()=>__X.times);L('home',look,'loaded',Math.round(t),'last drawn frame',x.at(-1),'then',await rate(p,2000))}})(),
])
await b.close()
