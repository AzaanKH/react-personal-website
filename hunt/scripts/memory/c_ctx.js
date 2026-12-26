// Uninstrumented: how many 3D cards until the room's own WebGL context is lost?
import { start, BASE } from './lib.js'
const gcEach = process.argv[2] === 'gc', max = Number(process.argv[3] ?? 25)
const s = await start({ instrument: false, args: process.argv[4] ? ['--max-active-webgl-contexts=' + process.argv[4]] : [] }); const { page, cdp } = s
await page.goto(BASE + '/room#view-screen'); await page.locator('canvas.loaded').waitFor(); await page.waitForTimeout(2000)
await page.locator('.shelf-filters button', { hasText: 'Consoles' }).click()
const count = async name => { const { result } = await cdp.send('Runtime.evaluate', { expression: name + '.prototype', objectGroup: 'q' }); const { objects } = await cdp.send('Runtime.queryObjects', { prototypeObjectId: result.objectId, objectGroup: 'q' }); const { result: r } = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objectId, functionDeclaration: 'function(){return this.length}', returnByValue: true }); await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'q' }); return r.value }
const b = page.locator('[data-inspect]'); const c = await b.count(); let lostAt = null
for (let i = 0; i < max; i++) {
  await b.nth(i % c).click(); await page.locator('dialog [data-status=ready]').waitFor({ timeout: 10000 }); await page.waitForTimeout(150); await page.keyboard.press('Escape'); await page.waitForTimeout(150)
  if (gcEach) await s.gc()
  if (await page.locator('.model-poster').count()) { lostAt = i + 1; break }
}
console.log({ gcEach, lostAt }); if (!lostAt || gcEach) { await s.gc(); console.log({ gl: await count('WebGL2RenderingContext'), canvas: await count('HTMLCanvasElement'), dialogs: await count('HTMLDialogElement') }) }
await s.snap('end')
await page.screenshot({ path: 'after-cards.png' })
await s.stop()
