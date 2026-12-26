// Crossing the phone breakpoint on /room 20 times in WebKit: is the 3D lost?
import { webkit } from '@playwright/test'
const { createDistServer } = await import(process.env.SITE + '/scripts/serve-dist.js')
const srv = createDistServer(); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port
const b = await webkit.launch(); const page = await b.newPage({ viewport: { width: 1200, height: 850 } })
await page.addInitScript(() => { const all = window.__c = [], seen = new WeakSet(), g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { const x = g.apply(this, a); if (x && a[0] === 'webgl2' && !seen.has(x)) { seen.add(x); all.push(new WeakRef(x)) } return x } })
await page.route(u => u.port !== String(port), r => r.fulfill({ status: 503, body: '' }))
await page.goto(`http://127.0.0.1:${port}/room`); await page.locator('canvas.loaded').waitFor(); let lost = null, i = 0
for (; i < 20; i++) { await page.setViewportSize({ width: i % 2 ? 1200 : 500, height: 850 }); await page.locator('canvas.loaded, .model-poster').first().waitFor({ timeout: 20000 }); await page.waitForTimeout(250); if (await page.locator('.model-poster').count()) { lost = i + 1; break } }
console.log(process.env.SITE, 'crossings', i, 'lost at', lost, await page.evaluate(() => ({ made: __c.length, live: __c.filter(r => r.deref() && !r.deref().isContextLost()).length }))); await b.close(); srv.closeAllConnections(); srv.close()
