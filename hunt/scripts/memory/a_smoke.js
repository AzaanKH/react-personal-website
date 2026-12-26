import { start, BASE } from './lib.js'
const s=await start(); const {page}=s
await page.goto(BASE+'/room'); await page.locator('canvas.loaded').waitFor(); await page.waitForTimeout(4000)
console.log(await page.evaluate(()=>{const g=document.querySelector('canvas').getContext('webgl2');const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)}))
await s.snap('room'); console.log((await page.evaluate(()=>__gpu.list(0))).join('\n'))
await page.screenshot({path:'room.png'}); await s.stop()
