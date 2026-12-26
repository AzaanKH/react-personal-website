// rAF timestamps after each idle draw
import {launch,open} from './lib.mjs'
const [,,gpu='soft',th='1',looks='anime,pixel']=process.argv
const b=await launch(gpu)
for(const look of looks.split(',')){const p=await open(b,{url:'/room',look,count:true,throttle:+th});await new Promise(r=>setTimeout(r,gpu==='soft'?9000:6000))
 const r=await p.evaluate(()=>new Promise(done=>{const S=window.__S,o=[];let n=0,d=S.draws,at=0,k=0;const go=now=>{ if(at){k++;if(k===2){o.push(Math.round(now-at));at=0}} if(S.draws>d){d=S.draws;if(!at){at=now;k=0}} if(o.length<8&&n++<900)requestAnimationFrame(go);else done(o)};requestAnimationFrame(go)}))
 console.log(gpu,'x'+th,look,'draw -> 2nd rAF ms',JSON.stringify(r));await p.context().close()}
await b.close()
