// Final pass alone against a full draw, straight from the canvas's drawing buffer.
import {launch,open} from './lib.mjs'
const [,,kind='desktop',gpu='metal']=process.argv
export const compare=p=>p.evaluate(()=>{const R=window.__room,g=R.renderer.getContext(),W=g.drawingBufferWidth,H=g.drawingBufferHeight
  const grab=f=>{const r=f();const a=new Uint8Array(W*H*4);g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,a);return [a,r]}
  const now=performance.now,t=performance.now();performance.now=()=>t
  const [fast,ok]=grab(()=>R.looks.breathe()),[full]=grab(()=>R.draw());performance.now=()=>t+3000
  const [later]=grab(()=>R.looks.breathe());performance.now=now
  let d=0,moved=0,lit=0;for(let i=0;i<full.length;i++){if(full[i]!==fast[i])d++;if(full[i]!==later[i])moved++;if(full[i])lit++}
  return {breathed:ok,differ:d,movedLater:moved,nonzero:lit,of:full.length}})
if(process.argv[1].endsWith('px.mjs')){
const b=await launch(gpu)
await Promise.all(['clear','cloudy','mist','rain','snow'].map(async sky=>{for(const theme of ['light','dark']){
  const p=await open(b,{url:`/room?look=anime&sky=${sky}`,theme,phone:kind==='phone',dpr:kind==='phone'?undefined:2})
  await new Promise(r=>setTimeout(r,6000))
  console.log(kind,gpu,sky,theme,JSON.stringify(await compare(p)));await p.context().close()}}))
await b.close()}
