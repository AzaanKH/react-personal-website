import { start, BASE } from './lib.js'
const which = process.argv[2], N = Number(process.argv[3] ?? 20), collect = process.argv[4] !== 'nogc'
const s = await start({ storage: process.argv[5] ? { room_look_v1: JSON.stringify({ look: process.argv[5] }) } : {} }); const { page } = s
const go = async p => { await page.goto(BASE + p); await page.locator('#main').waitFor(); await page.waitForTimeout(3500) }
const nav = n => page.getByRole('navigation').first().getByRole('link', { name: n, exact: true }).click()
const wait = ms => page.waitForTimeout(ms)
const look = async id => { if (!await page.locator('#look-panel').count()) await page.getByRole('button', { name: /^Style/ }).click(); await page.locator(`#look-panel input[value=${id}]`).check({ force: true }); await wait(500) }
const S = {
  nav: ['/', async () => { for (const n of ['Projects','Blog','About','Room','Contact']) { await nav(n); await wait(550) } await page.getByRole('link', { name: 'AK Home' }).click(); await wait(700) }],
  cards: ['/room#view-shelf', async i => { const b = page.locator('[data-inspect]'); const c = await b.count(); await b.nth(i % c).click(); await page.locator('dialog[open]').waitFor(); await wait(500); await page.keyboard.press('Escape'); await wait(200) }],
  glb: ['/room#view-screen', async i => { const b = page.locator('[data-inspect]'); const c = await b.count(); await b.nth(i % c).click(); await page.locator('dialog [data-status=ready]').waitFor({ timeout: 10000 }).catch(()=>console.log('noready',i)); await wait(150); await page.keyboard.press('Escape'); await wait(150) }],
  looks: ['/room', async () => { for (const l of ['anime','watercolour','pixel','blueprint','clay']) await look(l) }],
  breakpoint: ['/room', async () => { await page.setViewportSize({ width: 390, height: 844 }); await wait(1200); await page.setViewportSize({ width: 1440, height: 900 }); await wait(1200) }],
  areas: ['/room', async () => { for (const v of ['screen','shelf','desk','window']) { await page.locator(`[data-tour=walls] [data-view=${v}]`).click(); await wait(400); for (const f of await page.locator('.shelf-filters button').all()) { await f.click(); await wait(150) } } await page.locator('.clay-back').click(); await wait(500) }],
  projects: ['/', async () => { for (const c of await page.locator('.home-card').all()) { await c.click(); await wait(900); await page.getByRole('button', { name: 'Back to room' }).click(); await wait(700) } }],
  roomprojects: ['/room#projects', async i => { const r = page.locator('[data-project]:is(button,a)'); const c = await r.count(); await r.nth(i % c).click(); await wait(900); await page.keyboard.press('Escape'); await wait(400) }],
}
const [path, step] = S[which]
await go(path); if (which === 'glb') { await page.locator('.shelf-filters button', { hasText: 'Consoles' }).click(); await wait(500); console.log('cards', await page.locator('[data-inspect]').count()) }
await s.snap(which + ' start', collect)
let i = 0
for (let r = 0; r < 4; r++) { const warm = r === 0 ? Math.min(5, N) : N / 2; for (let k = 0; k < warm; k++) { try { await step(i++) } catch (e) { console.log('ERR', i, e.message.slice(0,300)); r = 9; break } }
  await s.snap(`${which} after ${i}`, collect) }
console.log(await page.evaluate(() => ({ poster: document.querySelectorAll('.model-poster').length, canvases: document.querySelectorAll('canvas').length, url: location.href })))
await s.stop()
