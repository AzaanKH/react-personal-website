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

// One load per page, then each width: loading is the slow part, and most of it is the 3D room.
for (const target of PAGES) {
  test(`${target.name} never scrolls sideways on small phones`, async ({ page }, testInfo) => {
    test.skip(!isPhone(testInfo) || !isChromium(testInfo), 'Small widths once, on the Chromium phone')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 320, height: 700 })
    await gotoPage(page, target.path)
    await page.waitForLoadState('load')
    for (const width of [320, 360, 375]) {
      await page.setViewportSize({ width, height: 700 })
      // The layout, then anything a ResizeObserver changes after it.
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      await expectNoSidewaysScroll(page, `${target.path} at ${width}px`)
      // The post scrolls inside #main, so a full-size screenshot can overflow
      // its comparison grid without making the document itself any wider.
      if (target.path.startsWith('/blog/')) {
        const overflow = await page.locator('.post-before-after').evaluateAll((grids) =>
          grids.filter((grid) => grid.scrollWidth > grid.clientWidth + 1).map((grid) => grid.innerText),
        )
        expect(overflow, `${target.path} comparisons at ${width}px`).toEqual([])
      }
    }
  })
}
