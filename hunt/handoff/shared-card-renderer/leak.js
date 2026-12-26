// GPU objects, heap and stale pixels over 36 cards of every kind.
import { start, BASE } from './lib.js'
const ids = process.env.IDS.split(','), N = Number(process.env.N ?? 36), quick = process.env.QUICK
const s = await start({ gpu: true }), { page } = s
await page.addInitScript(() => { window.__att = []; new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) { const c = n.nodeName === 'CANVAS' ? n : n.querySelector?.('dialog canvas, .room-stage canvas'); if (!c?.closest('dialog')) continue; const g = c.getContext('webgl2'); if (!g) continue; const w = g.drawingBufferWidth, h = g.drawingBufferHeight, p = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, p); __att.push([w, h, p.some(Boolean)]) } }).observe(document, { subtree: true, childList: true }) })
await page.goto(BASE + '/room'); await page.locator('canvas.loaded').waitFor(); await page.waitForTimeout(1500)
const kinds = {}
for (let i = 0; i < N; i++) {
  const id = ids[i % ids.length]; await page.evaluate(h => { location.hash = h }, id)
  await page.locator('dialog [data-status=ready]').waitFor({ timeout: 15000, state: 'attached' }); await page.waitForTimeout(quick ? 0 : 60); kinds[id] = 1
  await page.keyboard.press('Escape'); await page.locator('dialog').waitFor({ state: 'detached' })
  if ([ids.length - 1, 2 * ids.length - 1, N - 1].includes(i)) await s.snap('after ' + (i + 1))
}
const a = await page.evaluate(() => __att); console.log({ kinds: Object.keys(kinds).length, attached: a.length, dirty: a.filter(x => x[2]).length, sizes: [...new Set(a.map(x => x[0] + 'x' + x[1]))] })
await s.stop()
