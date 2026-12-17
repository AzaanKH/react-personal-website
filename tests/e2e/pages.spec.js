// Every URL the site serves, in each browser project: it loads without errors or CSP
// violations, has exactly one h1 and the right title, and never scrolls sideways.
import { PAGES, expect, expectNoSidewaysScroll, gotoPage, test } from './support.js'

for (const target of PAGES) {
  test(`${target.name} (${target.path}) loads cleanly`, async ({ page }) => {
    const response = await gotoPage(page, target.path)
    expect(response.status()).toBe(200)
    await page.waitForLoadState('load')

    await expect(page.locator('h1')).toHaveCount(1)
    if (target.title) await expect(page).toHaveTitle(target.title)

    await expectNoSidewaysScroll(page, target.path)
  })
}

test('prerendered HTML has the page content before JavaScript runs', async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Checks raw HTML once')
  for (const target of PAGES) {
    const html = await (await request.get(target.path)).text()
    const root = html.slice(html.indexOf('<div id="root">'))
    expect(root.match(/<h1[\s>]/g)?.length ?? 0, `${target.path}: prerendered h1 count`).toBe(1)
    expect(html, `${target.path}: canonical link`).toMatch(/<link rel="canonical" href="https:\/\/[^"]+"/)
  }
})

test('unknown paths get the 404 page', async ({ request }) => {
  const missing = await request.get('/this-page-does-not-exist')
  expect(missing.status()).toBe(404)
})

for (const [from, to] of [['/gaming', '/room#gaming'], ['/interests', '/room']]) {
  test(`renamed pages redirect from ${from} to ${to}`, async ({ page }) => {
    await page.goto(from)
    await expect(page).toHaveURL(to)
  })
}
