// In-app navigation: click -> new page's h1 on screen (first frame) and -> settled opacity.
import { start, BASE, stat } from './lib.js'
const phone = process.argv[2] === 'phone', throttle = Number(process.argv[3] ?? 1), N = Number(process.argv[4] ?? 5)
const s = await start({ phone, throttle }); const { page } = s; const R = {}
const slow = Math.max(1, throttle / 2)
async function hop(name, from, to) {
  if (phone && to !== '/' && to !== '/contact') { await page.locator('.site-menu').click(); await page.waitForTimeout(400) }
  await page.evaluate(to => { const o = window.__nav = {}; addEventListener('click', e => { o.t = e.timeStamp; const seen = location.pathname
    const f = n => { const h = document.querySelector('#main h1'); const w = document.querySelector('#main > div')
      if (location.pathname === to && h && !h.dataset.old) { const op = +getComputedStyle(w).opacity; if (!o.first) o.first = n - o.t; if (op > .5 && !o.half) o.half = n - o.t; if (op === 1) { o.full = n - o.t; return } } requestAnimationFrame(f) }
    document.querySelectorAll('#main h1').forEach(h => { h.dataset.old = 1 }); requestAnimationFrame(f) }, { once: true, capture: true }); __ev.loaf = [] }, to)
  if (to === '/') await page.locator('.site-brand').click(); else if (to === '/contact') await page.locator('.site-actions a').click()
  else await page.locator(`#site-links a[href="${to}"]`).click()
  await page.waitForTimeout(1300 * slow); const r = await page.evaluate(() => ({ ...__nav, loaf: Math.max(0, ...__ev.loaf.map(x => x.b)) }))
  const o = R[name] ??= { half: [], full: [], loaf: [] }; o.half.push(r.half); o.full.push(r.full); o.loaf.push(r.loaf)
}
// addEventListener once: on phone the menu tap would consume it, so register after it.
await page.goto(BASE + '/about'); await page.waitForTimeout(1500 * slow)
for (let i = 0; i < N; i++) { await hop('about>projects (no 3D built)', 0, '/projects'); await hop('projects>blog (no 3D built)', 0, '/blog'); await hop('blog>about (no 3D built)', 0, '/about') }
await page.goto(BASE + '/'); await page.locator('canvas.loaded').waitFor(); await page.waitForTimeout(3000 * slow)
for (let i = 0; i < N; i++) { await hop('home>about (3D leaves)', 0, '/about'); await hop('about>projects (3D parked)', 0, '/projects'); await hop('projects>room (3D reused)', 0, '/room'); await hop('room>home (3D handed on)', 0, '/') }
console.log(`## nav ${phone ? 'phone' : 'desktop'} ${throttle}x`); for (const [n, o] of Object.entries(R)) console.log(n.padEnd(32), 'half-visible', stat(o.half).padEnd(24), 'full', stat(o.full).padEnd(24), 'blocking', stat(o.loaf))
await s.stop()
