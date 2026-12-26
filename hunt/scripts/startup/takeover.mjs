// Variant: tap Menu once before React; is it visibly open before and still open after React takes over?
import { start } from './server.mjs'; import { createRequire } from 'node:module'; import fs from 'node:fs'
const { chromium } = createRequire(import.meta.dirname + '/repo/package.json')('@playwright/test')
const EX = /executablePath: '([^']+Testing)'/.exec(fs.readFileSync('run.mjs', 'utf8'))[1]
const b = await chromium.launch({ executablePath: EX })
for (const d of ['repo', 'variant']) for (const pg of ['/', '/about', '/room']) { const s = await start({ rtt: 150, kbps: 1600, dist: `${import.meta.dirname}/${d}/dist` })
  const c = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const p = await c.newPage(); const errs = []; p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message))
  await p.goto(s.url + pg, { waitUntil: 'commit' }); await p.waitForSelector('.site-menu'); await p.waitForTimeout(400); await p.tap('.site-menu'); await p.waitForTimeout(100)
  const st = () => p.evaluate(() => { const l = document.querySelector('#site-links'), a = l.querySelector('a'), r = a.getBoundingClientRect(); return { react: Object.keys(document.querySelector('.site-menu')).some(k => k.startsWith('__reactProps')), links: getComputedStyle(l).display, linkHeight: Math.round(r.height), hit: r.height > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === a, expanded: document.querySelector('.site-menu').getAttribute('aria-expanded') } })
  const early = await st(); await p.waitForTimeout(3500); const late = await st()
  await p.tap('.site-menu'); await p.waitForTimeout(300); console.log(d, pg, JSON.stringify({ early, late, closes: (await st()).links === 'none' || (await st()).expanded, errs })); await c.close(); s.close() }
await b.close(); process.exit()
