// Layout that only a real layout engine shows:
//   - layout shift while each page loads (CLS). CLAUDE.md promises CLS 0; the
//     fix-layout-shift skill re-checks it on Slow 4G, this catches regressions cheaply.
//     Chromium only: WebKit has no layout-shift API.
//   - small phones: nothing may scroll sideways at 320, 360 or 375px (the nav, the Home
//     toolbar and the status corners have each overflowed at one of these before)
import { PAGES, expect, expectNoSidewaysScroll, gotoPage, isChromium, isPhone, test } from './support.js'

const MAX_CLS = 0.02

for (const target of PAGES) {
  test(`${target.name} loads without layout shift`, async ({ page }, testInfo) => {
    test.skip(!isChromium(testInfo), 'Layout Instability API is Chromium-only')
    if (target.name === 'room') test.slow()
    await page.addInitScript(() => {
      window.__shifts = []
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.hadRecentInput) continue
          window.__shifts.push({
            value: entry.value,
            sources: (entry.sources ?? []).map((source) => {
              const node = source.node
              return node?.nodeType === 1 ? `${node.tagName.toLowerCase()}.${[...node.classList].join('.')}` : node?.nodeName ?? '?'
            }),
          })
        }
      }).observe({ type: 'layout-shift', buffered: true })
    })
    await gotoPage(page, target.path)
    await page.waitForLoadState('load')
    await page.waitForTimeout(1500)

    const shifts = await page.evaluate(() => window.__shifts)
    const cls = shifts.reduce((sum, shift) => sum + shift.value, 0)
    const detail = shifts.map((shift) => `${shift.value.toFixed(4)} ${shift.sources.join(', ')}`).join('\n')
    expect(cls, `CLS ${cls.toFixed(4)} on ${target.path}:\n${detail}`).toBeLessThanOrEqual(MAX_CLS)
  })
}

for (const width of [320, 360, 375]) {
  test(`nothing scrolls sideways at ${width}px`, async ({ page }, testInfo) => {
    test.skip(!isPhone(testInfo) || !isChromium(testInfo), 'Small widths once, on the Chromium phone')
    test.slow()
    await page.setViewportSize({ width, height: 700 })
    for (const target of PAGES) {
      await gotoPage(page, target.path)
      await page.waitForLoadState('load')
      await expectNoSidewaysScroll(page, target.path)
    }
  })
}
