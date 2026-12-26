// Full cost (CPU + GPU, finished by readPixels) of one frame, per look, view and pixel ratio.
import {launch,open} from './lib.mjs'
const [,,gpu='metal',looks='clay,anime,watercolour,pixel,blueprint',dpr='1',views='home,shelf']=process.argv
const b=await launch(gpu)
for(const look of looks.split(',')){
  const p=await open(b,{url:'/room',look,dpr:+dpr,reduced:true});await new Promise(r=>setTimeout(r,gpu==='soft'?5000:3000))
  for(const view of views.split(',')){
    if(view!=='home'){await p.evaluate(v=>{location.hash='view-'+v},view);await new Promise(r=>setTimeout(r,gpu==='soft'?4000:1500))}
    const f=await p.evaluate(async()=>{const R=window.__room,r=R.renderer,g=r.getContext(),px=new Uint8Array(4)
      const t=async f=>{const o=[];for(let i=0;i<8;i++){await new Promise(q=>setTimeout(q,20));const a=performance.now();f();const j=performance.now()-a;g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);if(i)o.push([performance.now()-a,j])}const s=o.map(x=>x[0]).sort((a,b)=>a-b),j=o.map(x=>x[1]).sort((a,b)=>a-b);return `${s[3].toFixed(1)} (${s[0].toFixed(1)}-${s[6].toFixed(1)}) js ${j[3].toFixed(1)}`}
      const [w,h,W,H]=R.size,o={px:W+'x'+H};o.now=await t(()=>R.draw())
      r.shadowMap.needsUpdate=true;o.withShadow=await t(()=>{r.shadowMap.needsUpdate=true;R.draw()})
      r.setSize(w,h,false);o.at1x=await t(()=>R.draw());r.setSize(W,H,false);R.draw();return o})
    console.log(gpu,look,view,JSON.stringify(f))
  }
  await p.context().close()
}
await b.close()
