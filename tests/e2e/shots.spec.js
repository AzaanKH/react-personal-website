// Screenshot gallery, not a test: every page in every project, light and dark, full page,
// into test-results/shots/<project>/. `npm run shots` runs it and writes a contact sheet
// (test-results/shots/index.html) to look over a UI change in one place. Skipped by the
// normal run (playwright.config.js leaves out @shots unless SHOTS=1).
import { PAGES, gotoPage, test } from './support.js'

for (const theme of ['light', 'dark']) {
  test.describe(`${theme}`, () => {
    test.use({ theme, reducedMotion: 'reduce' })
    for (const target of PAGES) {
      test(`${target.name} ${theme} @shots`, async ({ page }, testInfo) => {
        if (target.name === 'room') test.slow()
        await gotoPage(page, target.path)
        await page.waitForLoadState('load')
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(target.name === 'room' || target.name === 'home' ? 2500 : 800)
        await page.screenshot({
          path: `test-results/shots/${testInfo.project.name}/${target.name}-${theme}.png`,
          fullPage: true,
          animations: 'disabled',
        })
      })
    }
  })
}
