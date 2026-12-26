import {launch,open,sample} from './lib.mjs'
const b=await launch('metal')
for(const look of ['clay','anime','pixel','blueprint']){
  const p=await open(b,{url:'/room',look,count:true});await new Promise(r=>setTimeout(r,6000))
  const show=(n,r)=>{const f=Math.max(1,Math.round(r.drawn_s*r.s));console.log(look,n,'frames',f,'draws/f',Math.round(r.draws/f),'tris/f',Math.round(r.tris/f),'uni/f',Math.round(r.uni/f))}
  show('rest',await sample(p,2000))
  const box=await p.locator('.model-view canvas').boundingBox();const x=box.x+box.width*.5,y=box.y+box.height*.85
  show('small drag',await sample(p,1500,async()=>{await p.mouse.move(x,y);await p.mouse.down();for(let i=0;i<40;i++){await p.mouse.move(x+20*Math.sin(i/5),y);await new Promise(r=>setTimeout(r,16))}await p.mouse.up()}))
  for(const h of ['view-shelf','view-desk','view-screen'])show('fly '+h,await sample(p,2000,()=>p.evaluate(h=>{location.hash=h},h)))
  await p.context().close()
}
await b.close()
