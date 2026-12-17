// axe-core on every page, light and dark: WCAG 2.2 A/AA rules, failing on serious and
// critical findings (contrast, names, labels, landmarks). Contrast fixes keep coming back
// in this repo's history (secondary text faded below 4.5:1), and jsdom can't see colour.
import AxeBuilder from '@axe-core/playwright'
import { PAGES, expect, gotoPage, test } from './support.js'

// Chromium only. axe checks the DOM and computed styles, which match across engines, and
// in headless WebKit under parallel load it sometimes reported links in the UA's
// black/#0000ee, which the same page in WebKit on its own never showed.
test.skip(({ browserName }) => browserName !== 'chromium', 'axe runs on Chromium')

for (const theme of ['light', 'dark']) {
  test.describe(`${theme} theme`, () => {
    // axe fetch()es cross-origin stylesheets to read their colours, which connect-src
    // blocks; the page itself loads them with <link> (style-src), so that's axe's noise.
    test.use({ theme, reducedMotion: 'reduce', allowedProblems: [/connect-src.*fonts\.googleapis\.com|fonts\.googleapis\.com.*connect-src/] })

    for (const target of PAGES) {
      test(`${target.name} has no serious accessibility violations`, async ({ page }) => {
        await gotoPage(page, target.path)
        await page.waitForLoadState('load')
        // Entrances finish (reduced motion makes most instant) before colours are read.
        await page.waitForTimeout(600)

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          // The 3D scene's canvas is decorative; its controls are duplicated outside it.
          .exclude('canvas')
          .analyze()

        const serious = results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact))
        const report = serious.map((violation) =>
          [
            `${violation.id} (${violation.impact}): ${violation.help}`,
            ...violation.nodes.slice(0, 6).map((node) => `    ${node.target.join(' ')}  ${node.failureSummary?.split('\n')[1]?.trim() ?? ''}`),
          ].join('\n'),
        )
        expect(report, report.join('\n')).toEqual([])
      })
    }
  })
}
