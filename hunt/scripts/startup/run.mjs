import { start } from './server.mjs'; import { createRequire } from 'node:module'
const { chromium, webkit } = createRequire(import.meta.dirname + '/repo/package.json')('@playwright/test')
const arg = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')))
const N = +(arg.n ?? 5), nets = { fast: [20, 20000, 1], '4g': [150, 1600, 4], '3g': [400, 400, 6] }
const pages = (arg.pages ?? '/,/about,/projects,/projects/paxos,/blog,/blog/how-my-portfolio-became-a-room,/room,/contact').split(',')
const med = a => { a = a.filter(x => x != null).sort((x, y) => x - y); return a.length ? `${Math.round(a[a.length >> 1])} [${Math.round(a[0])}-${Math.round(a.at(-1))}]` : '-' }
const fault = arg.fault && (p => { const [re, how] = arg.fault.split('@'); return new RegExp(re).test(p) ? (isNaN(how) ? how : +how) : 0 })
const gpu = arg.gpu !== '0'
const b = await (arg.browser === 'webkit' ? webkit : chromium).launch(arg.browser === 'webkit' ? { executablePath: '/Users/azaankhalfe/Library/Caches/ms-playwright/webkit-2388/pw_run.sh' } : { executablePath: '/Users/azaankhalfe/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', args: gpu ? ['--use-angle=metal', '--enable-gpu'] : [] })
for (const net of (arg.nets ?? 'fast,4g').split(',')) for (const pg of pages) {
  const [rtt, kbps, cpu] = nets[net], R = []
  const s = await start({ rtt, kbps, prio: arg.prio !== '0', fault, dist: arg.dist })
  for (let i = 0; i < N; i++) {
    const ctx = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })
    const page = await ctx.newPage()
    if (cpu > 1 && !arg.browser) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +(arg.cpu ?? cpu) })
    if (arg.tap) await page.addInitScript(() => { window.__tap = 1 })
    await page.addInitScript(() => {
      const m = window.__m = { lt: [], shift: 0 }
      const ob = (type, f) => { try { new PerformanceObserver(l => l.getEntries().forEach(f)).observe({ type, buffered: true }) } catch {} }
      ob('longtask', e => m.lt.push([e.startTime, e.duration])); ob('largest-contentful-paint', e => { m.lcp = e.startTime; m.el = e.element?.tagName + '.' + (e.element?.className || '') + ' ' + (e.url || '') }); ob('layout-shift', e => m.shift += e.value)
      const find = () => { const el = document.querySelector('.site-menu'); if (el && Object.keys(el).some(k => k.startsWith('__reactProps'))) m.react = performance.now(); else setTimeout(find, 10) }; find()
      // would a tap on Menu work? tap every 50 ms from the first moment it exists
      const tap = () => { if (m.menu) return; const el = document.querySelector('.site-menu'); if (el) { m.seen ??= performance.now(); el.click(); setTimeout(() => { if (document.querySelector('.site-menu')?.getAttribute('aria-expanded') === 'true') m.menu = performance.now(); else setTimeout(tap, 50) }, 0) } else setTimeout(tap, 50) }
      if (window.__tap) tap()
    })
    s.reset()
    await page.goto(s.url + pg, { waitUntil: 'commit' })
    try { await page.waitForFunction(() => window.__m.react, null, { timeout: +(arg.wait ?? 60000) }) } catch {}
    await page.waitForTimeout(net === 'fast' ? 2500 : +(arg.after ?? 4000))
    const r = await page.evaluate(() => { const m = window.__m; const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime
      return { ...m, fcp, tbt: m.lt.filter(([t]) => t > (fcp ?? 0)).reduce((a, [, d]) => a + d - 50, 0), max: Math.max(0, ...m.lt.map(x => x[1])) } })
    const sum = f => s.log.filter(l => l.end && f(l)).reduce((a, l) => a + l.bytes, 0) / 1024
    r.js = sum(l => l.p.endsWith('.js')); r.all = sum(() => true); r.log = s.log.map(l => ({ ...l })); R.push(r); await ctx.close()
  }
  const g = k => med(R.map(r => r[k]))
  console.log(`${net} ${pg}\n  fcp ${g('fcp')} lcp ${g('lcp')} react ${g('react')} tbt ${g('tbt')} maxTask ${g('max')} menuSeen ${g('seen')} menuOpens ${g('menu')} (ok ${R.filter(r => r.menu).length}/${R.length}) jsKB ${g('js')} allKB ${g('all')} cls ${R[0].shift.toFixed(3)} el ${R[0].el}`)
  if (arg.log) for (const l of R[0].log) console.log(`    u${l.u} ${l.at}->${l.end} ${l.bytes} ${l.p}`)
  s.close()
}
await b.close(); process.exit()
