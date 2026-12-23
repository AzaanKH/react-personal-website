// Screenshot gallery, not a test: every page in every project, light and dark, full page,
// into test-results/shots/<project>/. `npm run shots` runs it and writes a contact sheet
// (test-results/shots/index.html) to look over a UI change in one place. Skipped by the
// normal run (playwright.config.js leaves out @shots unless SHOTS is set).
//
// `npm run looks` takes the Room and Home in every style, sky and theme instead (@looks).
import { LOOKS, SKIES } from '../../src/studio/looks.js'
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

for (const theme of ['light', 'dark']) {
  test.describe(`${theme}`, () => {
    test.use({ theme, reducedMotion: 'reduce' })
    for (const [name, path] of [['room', '/room'], ['home', '/']]) {
      for (const { id: look } of LOOKS) {
        for (const sky of SKIES) {
          test(`${name} ${look} ${sky} ${theme} @looks`, async ({ page }, testInfo) => {
            test.slow()
            await gotoPage(page, `${path}?look=${look}&sky=${sky}`)
            await page.waitForLoadState('load')
            await page.evaluate(() => document.fonts.ready)
            await page.waitForTimeout(2500)
            await page.screenshot({
              path: `test-results/looks/${testInfo.project.name}/${name}-${look}-${sky}-${theme}.png`,
              animations: 'disabled',
            })
          })
        }
      }
    }
  })
}
