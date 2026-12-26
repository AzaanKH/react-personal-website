// Click latency (event to next paint, Event Timing API) on /room at rest.
import {launch,open,sample} from './lib.mjs'
const [,,gpu='soft',th='1',n='8',cases='clay:,anime:,anime:b,anime:c,anime:bc,pixel:,pixel:c']=process.argv
const b=await launch(gpu)
for(const c of cases.split(',')){const [look,v]=c.split(':')
  const p=await open(b,{url:'/room?v='+v,look,throttle:+th})
  await p.evaluate(()=>{window.__E=[];new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.interactionId)window.__E.push([e.name,e.duration,e.interactionId])}).observe({type:'event',durationThreshold:16,buffered:true})})
  await new Promise(r=>setTimeout(r,gpu==='soft'?10000:5000))
  const s=await sample(p,4000)
  const btn=p.locator('.model-toolbar button',{hasText:/style|clay|anime|pixel/i}).first(),box=await btn.boundingBox()
  for(let i=0;i<+n;i++){await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.up();await new Promise(r=>setTimeout(r,900+137*(i%4)))}
  const d=await p.evaluate(()=>{const m={};for(const[,d,i]of window.__E)m[i]=Math.max(m[i]||0,d);return Object.values(m).sort((a,b)=>a-b)})
  console.log(gpu,'x'+th,look,'v='+v,'raf/s',s.raf_s,'main%',s.main_pct,'gpu-cpu%',s.gpu_cpu,'| INP n',d.length,'median',d[d.length>>1],'range',d[0]+'-'+d.at(-1))
  await p.context().close()
}
await b.close()
