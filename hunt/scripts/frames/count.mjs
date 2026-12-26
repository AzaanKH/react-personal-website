import {launch,open,sample} from './lib.mjs'
const b=await launch(process.argv[2]||'metal')
const pr=(n,r)=>{const f=Math.max(1,Math.round(r.drawn_s*r.s));console.log(n.padEnd(34),`raf/s ${r.raf_s} drawn/s ${r.drawn_s} | per drawn frame: draws ${Math.round(r.draws/f)} tris ${Math.round(r.tris/f)} uni ${Math.round(r.uni/f)} clears ${(r.clears/f).toFixed(1)} | total draws ${r.draws} layouts/s ${r.layouts_s} styles/s ${r.styles_s} gbcr ${r.gbcr} timers ${r.timers} p50 ${r.p50} p95 ${r.p95} max ${r.max}`)}
let first=true
for(const look of ['clay','anime','watercolour','pixel','blueprint'])for(const url of ['/','/room']){
  const p=await open(b,{url,look,count:true})
  if(first){first=false;console.log(await p.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))}
  await new Promise(r=>setTimeout(r,url==='/'?11000:5000))
  const n=look+' '+url
  pr(n+' rest',await sample(p,3000))
  const box=await p.locator('.model-view canvas').boundingBox();const x=box.x+box.width*.5,y=box.y+box.height*.85
  pr(n+' drag',await sample(p,1500,async()=>{await p.mouse.move(x,y);await p.mouse.down();for(let i=0;i<60;i++){await p.mouse.move(x+i*3,y);await new Promise(r=>setTimeout(r,16))}await p.mouse.up()}))
  if(url==='/room'){
    for(const h of ['view-shelf','view-desk','view-screen','football','ddia']){
      pr(n+' fly '+h,await sample(p,2000,()=>p.evaluate(h=>{location.hash=h},h)))
      pr(n+' rest '+h,await sample(p,1500))
    }
  }
  await p.context().close()
}
await b.close()
