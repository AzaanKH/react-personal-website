// One trial: open MAX cards in WebKit (iPhone 15), report when the Room's context is lost and how many contexts live.
import { webkit, devices } from '@playwright/test'
const { createDistServer } = await import(process.env.SITE + '/scripts/serve-dist.js')
const srv = createDistServer(); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port
const b = await webkit.launch(); const c = await b.newContext({ ...devices['iPhone 15'] }); const page = await c.newPage()
page.on('pageerror', e => console.log('PAGEERROR', e.message))
await page.addInitScript(() => { const all = window.__c = [], seen = new WeakSet(), g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { const x = g.apply(this, a); if (x && a[0] === 'webgl2' && !seen.has(x)) { seen.add(x); all.push(new WeakRef(x)) } return x } })
await page.route(u => u.port !== String(port), r => r.fulfill({ status: 503, body: '' }))
await page.goto(`http://127.0.0.1:${port}/room#view-screen`); await page.locator('canvas.loaded').waitFor(); await page.waitForTimeout(1500)
const l = page.locator('[data-inspect]'), n = await l.count(), MAX = Number(process.env.MAX ?? 32); let lost = null, i = 0
const read = () => page.evaluate(() => ({ made: __c.length, live: __c.filter(r => r.deref() && !r.deref().isContextLost()).length }))
let peak = 0
for (; i < MAX; i++) { await l.nth(i % n).tap(); await page.locator('dialog [data-status=ready]').waitFor({ timeout: 10000, state: 'attached' }); await page.waitForTimeout(150); peak = Math.max(peak, (await read()).live); await page.locator('.room-card-close').tap(); await page.waitForTimeout(150); if (await page.locator('.model-poster').count()) { lost = i + 1; break } }
console.log(JSON.stringify({ site: process.env.SITE, items: n, lostAt: lost, peakLive: peak, ...await read(), toolbar: await page.locator('.model-toolbar').isVisible().catch(() => null) })); await b.close(); srv.closeAllConnections(); srv.close()
