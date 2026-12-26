import { start, BASE, stat, med } from './lib.js'
const phone = process.argv[2] === 'phone', throttle = Number(process.argv[3] ?? 1), N = Number(process.argv[4] ?? 5), only = process.argv[5]
const s = await start({ phone, throttle }); const { page } = s
const wait = ms => page.waitForTimeout(ms), slow = Math.min(3, Math.max(1, throttle / 2))
const open = async p => { await page.goto(BASE + p, { waitUntil: 'domcontentloaded' }); await page.locator('#main').waitFor(); await wait(3000 * slow) }
const press = async l => phone ? l.tap() : l.click()
const res = {}
async function m(name, act, settle = 700) {
  if (!await page.evaluate(() => !!window.__react)) return
  const a = await s.metrics()
  await page.evaluate(() => { __react.reset(); __ev.events = []; __ev.loaf = [] })
  await act(); await wait(settle * slow)
  const r = await page.evaluate(() => ({ e: __ev.events, l: __ev.loaf, c: __react.commits, r: __react.rendered, n: __react.names }))
  const b = await s.metrics(); const o = res[name] ??= { inp: [], loaf: [], c: [], r: [], style: [], layout: [], script: [], delay: [] }
  o.inp.push(Math.max(0, ...r.e.map(x => x.d))); o.delay.push(Math.max(0, ...r.e.map(x => x.proc))); o.loaf.push(Math.max(0, ...r.l.map(x => x.d))); o.c.push(r.c); o.r.push(r.r); o.n = r.n
  for (const [k, K] of [['style', 'RecalcStyleDuration'], ['layout', 'LayoutDuration'], ['script', 'ScriptDuration']]) o[k].push((b[K] - a[K]) * 1000)
}
const T = {
  async about() { await open('/about'); for (let i = 0; i < N; i++) { if (phone) { const b = page.locator('.site-menu'); await m('menu open', () => press(b)); await m('menu close', () => press(b)) }
    await m('theme toggle (about)', () => press(page.locator('.theme-switch')), 1000) } },
  async home() { await open('/'); for (let i = 0; i < N; i++) { await m('theme toggle (home 3D)', () => press(page.locator('.theme-switch')), 1000)
    const c = page.locator('.home-card').nth(i % 2); await m('home open project', () => press(c), 1200); await m('home close project', () => press(page.locator('.home-back')), 1200) } },
  async contact() { await open('/contact'); await press(page.locator('#message')); for (let i = 0; i < N; i++) await m('contact 20 keys', () => page.keyboard.type('hello there a phrase', { delay: 40 }), 200) },
  async tv() { await open('/room#view-screen'); for (let i = 0; i < N; i++) { const f = page.locator('.shelf-filters button'); const n = await f.count(); 
    for (let k = 1; k <= n; k++) { const t = await f.nth(k % n).innerText(); await m('filter ' + t, () => press(f.nth(k % n))); if (/Movies/.test(t)) { const a = page.getByRole('button', { name: /Show all|^All \d|Collapse/ }).first(); if (await a.count()) { await m('Show all movies', () => press(a)); await m('Collapse movies', () => press(page.getByRole('button', { name: /Collapse/ }).first())); 
      const p = page.locator('#movies a, #movies button').nth(1); await m('movie card open', () => press(p)); await m('movie card close', () => press(page.locator('.room-card-close'))) } } } } },
  async shelf() { await open('/room#view-shelf'); for (let i = 0; i < N; i++) { await m('book card open', () => press(page.locator('.shelf-covers [data-inspect]').nth(i))); await m('book card close', () => press(page.locator('.room-card-close'))) }
    await press(page.locator('.shelf-filters button', { hasText: /Keep/ })); await wait(800); for (let i = 0; i < N; i++) { await m('3D card open', () => press(page.locator('[data-inspect]').nth(i % 4)), 1800); await m('3D card close', () => press(page.locator('.room-card-close'))) } },
  async looks() { await open('/room'); const b = page.getByRole('button', { name: /^Style/ }); await m('style menu open', () => press(b)); for (let i = 0; i < Math.min(N, 3); i++) for (const l of ['anime', 'watercolour', 'pixel', 'blueprint', 'clay']) await m(`look ${l}${i ? '' : ' FIRST'}`, () => press(page.locator('#look-panel label', { has: page.locator(`input[value=${l}]`) })), 1500) },
  async blog() { for (const p of ['how-my-portfolio-became-a-room', 'making-a-codebase-agent-friendly']) { await open('/blog/' + p); const max = await page.evaluate(() => { const e = document.getElementById('main'); return e.scrollHeight - e.clientHeight })
    for (let i = 0; i < N; i++) { await page.evaluate(() => { document.getElementById('main').scrollTop = 0 }); await wait(300)
      await m('scroll ' + p.slice(0, 12), () => page.evaluate(max => new Promise(done => { const e = document.getElementById('main'); let k = 0; const gaps = window.__gaps = []; let t = performance.now(); const f = n => { gaps.push(n - t); t = n; e.scrollTop = max * ++k / 120; k < 120 ? requestAnimationFrame(f) : done() }; requestAnimationFrame(f) }), max), 100)
      const o = res['scroll ' + p.slice(0, 12)]; const g = await page.evaluate(() => __gaps.slice(1)); (o.p95 ??= []).push(g.sort((a, b) => a - b)[Math.floor(g.length * .95)]) } } },
}
for (const [k, f] of Object.entries(T)) { if (only && !only.split(',').includes(k)) continue; try { await f() } catch (e) { console.log('ERR', k, e.message.slice(0, 250)) } }
console.log(`## ${phone ? 'phone' : 'desktop'} ${throttle}x`)
for (const [n, o] of Object.entries(res)) console.log(n.padEnd(28), 'INP', stat(o.inp).padEnd(20), 'LoAF', stat(o.loaf).padEnd(20), `commits ${med(o.c)} rendered ${med(o.r)} | style ${med(o.style).toFixed(0)} layout ${med(o.layout).toFixed(0)} script ${med(o.script).toFixed(0)}ms`, o.p95 ? `p95 gap ${med(o.p95).toFixed(0)}` : '')
if (process.env.NAMES) for (const [n, o] of Object.entries(res)) console.log(n, JSON.stringify(o.n))
await s.stop()
