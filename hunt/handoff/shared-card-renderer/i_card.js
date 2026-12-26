// click -> 3D object drawn, and the main-thread block it causes, per site copy.
import { start, BASE, stat } from './lib.js'
const phone = process.argv[2] === 'phone', throttle = Number(process.argv[3] ?? 1), gpu = process.argv[4] !== 'soft'
const s = await start({ phone, throttle, gpu }); const { page } = s; await page.goto(BASE + '/room#view-screen'); await page.locator('canvas.loaded').waitFor({ timeout: 60000 }); await page.waitForTimeout(3000)
const l = page.locator('[data-inspect]'), n = await l.count(), t = [], b = []; let first
for (let i = 0; i < 11; i++) {
  await page.evaluate(() => { __ev.loaf = []; window.__r = null; addEventListener('click', e => { const f = n => { if (document.querySelector('dialog [data-status=ready]')) __r = n - e.timeStamp; else requestAnimationFrame(f) }; requestAnimationFrame(f) }, { once: true, capture: true }) })
  if (phone) await l.nth(i % n).tap(); else await l.nth(i % n).click()
  await page.waitForFunction(() => __r, null, { timeout: 30000 }); await page.waitForTimeout(600)
  const r = await page.evaluate(() => ({ r: __r, b: Math.max(0, ...__ev.loaf.map(x => x.b)) })); if (i) { t.push(r.r); b.push(r.b) } else first = r
  await page.keyboard.press('Escape'); await page.waitForTimeout(400)
}
console.log(process.env.SITE ?? 'today', process.argv.slice(2).join(' '), 'first', Math.round(first.r), 'blocked', first.b, '| later ready', stat(t), 'longest block', stat(b)); await s.stop()
