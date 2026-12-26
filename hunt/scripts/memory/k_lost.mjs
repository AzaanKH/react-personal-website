import { webkit, devices } from '@playwright/test'
import os from 'node:os'
const { createDistServer } = await import((process.env.SITE ?? '../repo') + '/scripts/serve-dist.js')
const srv = createDistServer(); const port = 6050 + process.pid % 900; await new Promise(r => srv.listen(port, '127.0.0.1', r))
const b = await webkit.launch({ executablePath: os.homedir() + '/Library/Caches/ms-playwright/webkit-2388/pw_run.sh' })
const c = await b.newContext({ ...devices['iPhone 15'] }); const page = await c.newPage(); page.on('console', m => { if (/WebGL|context/i.test(m.text())) console.log('C', m.text().slice(0, 150)) })
await page.route(u => u.port !== String(port), r => r.fulfill({ status: 503, body: '' }))
await page.goto(`http://127.0.0.1:${port}/room#view-screen`); await page.locator('canvas.loaded').waitFor(); await page.waitForTimeout(1500)
await page.waitForTimeout(500)
const l = page.locator('[data-inspect]'), n = await l.count(); let lost = null
for (let i = 0; i < Number(process.env.MAX ?? 40); i++) { await l.nth(i % n).tap(); await page.locator('dialog [data-status=ready]').waitFor({ timeout: 10000, state: 'attached' }); await page.waitForTimeout(Number(process.env.PACE ?? 150)); await page.locator('.room-card-close').tap(); await page.waitForTimeout(150); if (await page.locator('.model-poster').count()) { lost = i + 1; break } }
console.log({ site: process.env.SITE ?? 'today', lost }); const st = () => page.evaluate(() => ({ url: location.pathname + location.hash, poster: document.querySelectorAll('.model-poster').length, pinsShown: [...document.querySelectorAll('.clay-pin')].filter(e => getComputedStyle(e).visibility === 'visible' && !e.hidden).length, toolbar: getComputedStyle(document.querySelector('.model-toolbar') ?? document.body).visibility })); console.log(await st()); await page.screenshot({ path: 'wk-lost-phone.png' }); await page.locator('.site-menu').tap(); await page.waitForTimeout(400); await page.locator('#site-links a[href="/about"]').tap(); await page.waitForTimeout(1500); await page.locator('.site-menu').tap(); await page.waitForTimeout(400); await page.locator('#site-links a[href="/room"]').tap(); await page.waitForTimeout(4000); console.log('after leaving and returning', await st()); await b.close(); srv.closeAllConnections(); srv.close()
