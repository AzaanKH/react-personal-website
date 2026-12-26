import { start } from './server.mjs'; import { createRequire } from 'node:module'; import fs from 'node:fs'
const { chromium } = createRequire(import.meta.dirname + '/repo/package.json')('@playwright/test')
const EX = /executablePath: '([^']+Testing)'/.exec(fs.readFileSync('run.mjs', 'utf8'))[1]
const b = await chromium.launch({ executablePath: EX, args: ['--use-angle=metal', '--enable-gpu'] })
for (const pg of ['/', '/about', '/projects', '/projects/paxos', '/blog', '/blog/how-my-portfolio-became-a-room', '/room', '/contact']) {
  const s = await start({ rtt: 150, kbps: 1600, dist: process.argv[2] })
  const ctx = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage()
  await p.addInitScript(() => { window.__l = []; new PerformanceObserver(l => l.getEntries().forEach(e => __l.push([Math.round(e.startTime), e.size, e.element?.tagName, (e.element?.textContent || '').slice(0, 25)]))).observe({ type: 'largest-contentful-paint', buffered: true }) })
  await p.coverage.startJSCoverage(); await p.goto(s.url + pg); await p.waitForTimeout(3500)
  const cov = await p.coverage.stopJSCoverage()
  const l = await p.evaluate(() => [__l, document.fonts.size, [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + f.style)])
  console.log(pg, JSON.stringify(l))
  for (const c of cov) { const used = new Uint8Array(c.source.length); // outer first
    const rs = c.functions.flatMap(f => f.ranges).sort((a, b) => (b.endOffset - b.startOffset) - (a.endOffset - a.startOffset)); for (const r of rs) used.fill(r.count ? 1 : 0, r.startOffset, r.endOffset)
    console.log('   ', c.url.split('/').pop().slice(0, 30), c.source.length, 'used', Math.round(100 * used.reduce((a, x) => a + x, 0) / used.length) + '%') }
  await ctx.close(); s.close()
}
await b.close(); process.exit()
