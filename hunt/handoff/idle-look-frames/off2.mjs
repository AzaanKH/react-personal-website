import {launch,open} from './lib.mjs'
const b=await launch('metal');const w=ms=>new Promise(r=>setTimeout(r,ms))
const pre=()=>{const X=window.__X=[];let last=-1;for(const k of ['drawArrays','drawElements']){const o=WebGL2RenderingContext.prototype[k];WebGL2RenderingContext.prototype[k]=function(...a){const c=document.timeline.currentTime;if(c!==last){last=c;X.push(Math.round(c))}return o.apply(this,a)}}}
for(const look of ['anime','pixel'])for(let i=0;i<3;i++){const p=await open(b,{url:'/?look='+look,before:p=>p.addInitScript(pre)});await w(8000)
 // the longest run of idle frames ends where the scenery stops
 console.log(look,await p.evaluate(()=>{const x=__X;return 'first '+x[0]+' last '+x.at(-1)+' = '+(x.at(-1)-x[0])+' ms'}));await p.context().close()}
const p=await open(b,{url:'/room?look=anime',before:p=>p.addInitScript(pre)});await w(5000)
const f=()=>p.evaluate(async()=>{const a=__X.length;await new Promise(r=>setTimeout(r,1500));return __X.length-a})
console.log('on screen',await f());await p.evaluate(()=>{document.querySelector('.room-page').style.transform='translateY(3000px)'});await w(400);console.log('off screen',await f());await p.evaluate(()=>{document.querySelector('.room-page').style.transform=''});await w(400);console.log('back',await f())
await b.close()
