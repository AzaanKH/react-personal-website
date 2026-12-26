import {launch,open,sample} from './lib.mjs'
const [,,gpu='metal',th='1',runs='5',look='anime',ph='']=process.argv
const med=a=>{a=[...a].sort((x,y)=>x-y);return `${a[a.length>>1]} (${a[0]}-${a.at(-1)})`}
const b=await launch(gpu)
for(const v of ['','b','bt']){
  const p=await open(b,{url:'/room?v='+v,look,throttle:+th,phone:ph==='phone'});await new Promise(r=>setTimeout(r,gpu==='soft'?9000:6000))
  const R=[];for(let i=0;i<+runs;i++)R.push(await sample(p,3000))
  console.log(gpu,'x'+th,ph,look,'v='+v,'| raf/s',med(R.map(r=>r.raf_s)),'| cpu% renderer',med(R.map(r=>r.rend_cpu)),'gpu-proc',med(R.map(r=>r.gpu_cpu)),'main%',med(R.map(r=>r.main_pct)))
  // full cost of one drawn frame, GPU included
  const f=await p.evaluate(()=>{const R=window.__room,g=R.renderer.getContext(),px=new Uint8Array(4),t=f=>{const o=[];for(let i=0;i<9;i++){const a=performance.now();f();g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);o.push(performance.now()-a)}o.sort((a,b)=>a-b);return [o[4],o[0],o[8]].map(x=>+x.toFixed(1))};return {size:R.size,draw:t(()=>R.draw()),breathe:t(()=>R.looks.breathe())}})
  if(v==='')console.log('   one frame ms, median/min/max:',JSON.stringify(f))
  await p.context().close()
}
await b.close()
