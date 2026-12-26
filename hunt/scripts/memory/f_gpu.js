import { start, BASE } from './lib.js'
for (const phone of [false, true]) for (const look of ['clay','anime','pixel']) { const s = await start({ phone, storage: { room_look_v1: JSON.stringify({ look, moving: true }) } }); const { page } = s
 await page.goto(BASE + '/room'); await page.locator('canvas.loaded').waitFor(); await page.waitForTimeout(3500); const r = await s.snap(`${phone ? 'phone' : 'desk'} ${look}`)
 if (look === 'anime') console.log((await page.evaluate(() => __gpu.list(0))).filter(x => +x.split(' ').at(-1) > 1).join('\n')); await s.stop() }
