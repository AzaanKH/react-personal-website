// Chromium held to 8 contexts: does the Room survive 32 cards?
import { start, BASE } from './lib.js'
const s = await start({ instrument: false, args: ['--max-active-webgl-contexts=8'] }), { page } = s
await page.goto(BASE + '/room#view-screen'); await page.locator('canvas.loaded').waitFor(); await page.waitForTimeout(1000)
const l = page.locator('[data-inspect]'), n = await l.count(); let lost = null
for (let i = 0; i < 32; i++) { await l.nth(i % n).click(); await page.locator('dialog [data-status=ready]').waitFor({ timeout: 10000, state: 'attached' }); await page.keyboard.press('Escape'); await page.waitForTimeout(100); if (await page.locator('.model-poster').count()) { lost = i + 1; break } }
console.log(process.env.SITE, 'limit 8, lost at', lost); await s.stop()
