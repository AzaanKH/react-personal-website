// node idle.mjs metal|soft throttle runs   : CPU at rest on /room per look, plus frame cost
import {launch,open,sample} from './lib.mjs'
const [,,gpu='metal',th='1',runs='5',looks='clay,anime,pixel',ph='',url='/room']=process.argv
const med=a=>{a=[...a].sort((x,y)=>x-y);return `${a[a.length>>1]} (${a[0]}-${a.at(-1)})`}
for(const look of looks.split(',')){
  const b=await launch(gpu)
  const p=await open(b,{url,look,throttle:+th,phone:ph==='phone'});await new Promise(r=>setTimeout(r,url==='/'?14000:7000))
  const R=[];for(let i=0;i<+runs;i++)R.push(await sample(p,4000))
  console.log(gpu,'x'+th,ph,url,look,'| drawn/s',med(R.map(r=>r.drawn_s)),'raf/s',med(R.map(r=>r.raf_s)),'| cpu% renderer',med(R.map(r=>r.rend_cpu)),'gpu-proc',med(R.map(r=>r.gpu_cpu)),'main%',med(R.map(r=>r.main_pct)),'| js ms/frame',med(R.map(r=>r.p50??0)))
  await b.close()
}
