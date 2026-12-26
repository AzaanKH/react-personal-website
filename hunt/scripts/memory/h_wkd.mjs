import { webkit, devices } from '@playwright/test'
import os from 'node:os'
const { createDistServer } = await import((process.env.SITE ?? '../repo') + '/scripts/serve-dist.js')
const srv = createDistServer(); const port = 6050 + process.pid % 900; await new Promise(r => srv.listen(port, '127.0.0.1', r))
const b = await webkit.launch({ executablePath: os.homedir() + '/Library/Caches/ms-playwright/webkit-2388/pw_run.sh' })
const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const page = await c.newPage(); page.on('console', m => { if (/WebGL|context/i.test(m.text())) console.log('C', m.text().slice(0, 150)) })
await page.route(u => u.port !== String(port), r => r.fulfill({ status: 503, body: '' }))
await page.goto(`http://127.0.0.1:${port}/room#view-screen`); await page.locator('canvas.loaded').waitFor(); await page.waitForTimeout(1500)
await page.waitForTimeout(500)
const l = page.locator('[data-inspect]'), n = await l.count(); let lost = null
for (let i = 0; i < Number(process.env.MAX ?? 40); i++) { await l.nth(i % n).click(); await page.locator('dialog [data-status=ready]').waitFor({ timeout: 10000, state: 'attached' }); await page.waitForTimeout(Number(process.env.PACE ?? 150)); await page.locator('.room-card-close').click(); await page.waitForTimeout(150); if (await page.locator('.model-poster').count()) { lost = i + 1; break } }
console.log({ site: process.env.SITE ?? 'today', lost }); await page.screenshot({ path: 'webkit-lost.png' }); await b.close(); srv.closeAllConnections(); srv.close()
