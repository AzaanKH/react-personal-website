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

for (const [theme, icon] of [['dark', 'moon'], ['light', 'sun'], ['system', 'monitor']]) {
  test.describe(`saved ${theme} theme`, () => {
    test.use({ theme })
    test('the prerender and interactive header show the same icon', async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme === 'dark' ? 'light' : 'dark' })
      const app = Promise.withResolvers()
      await page.route('**/assets/index-*.js', async route => {
        await app.promise
        await route.continue()
      })
      const button = page.locator('.theme-switch')
      const visible = button.locator('svg:visible')
      // At navigation commit WebKit may still be waiting for the stylesheet.
      // Match the whole list so the assertion waits for exactly one visible icon.
      const expectedIcon = [new RegExp(`lucide-${icon}\\b`)]
      try {
        await page.goto('/about', { waitUntil: 'commit' })
        await expect(button).toBeDisabled()
        await expect(visible).toHaveClass(expectedIcon)
      } finally {
        app.resolve()
      }
      await expect(button).toBeEnabled()
      await expect(visible).toHaveClass(expectedIcon)
    })
  })
}

test('reduced motion starts on the saved page color before the main stylesheet arrives', async ({ page }) => {
  // The fixture saves light while the device itself prefers dark.
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  const css = Promise.withResolvers()
  await page.route('**/assets/index-*.css', async route => {
    await css.promise
    await route.continue()
  })
  const root = page.locator('html')
  try {
    await page.goto('/about', { waitUntil: 'commit' })
    await expect(root).toHaveAttribute('data-initial-theme', 'light')
    await expect(root).toHaveCSS('background-color', 'rgb(253, 251, 247)')
    await expect(page.locator('meta[name="theme-color"][content="#fdfbf7"]')).toHaveCount(2)
  } finally {
    css.resolve()
  }
  await expect(page.locator('.theme-switch')).toBeEnabled()
  await expect(root).toHaveCSS('background-color', 'rgb(253, 251, 247)')
  await expect(page.locator('#main > div').first()).toHaveCSS('will-change', 'auto')
})

// The server's answers don't depend on the browser, so these run once.
test('unknown paths get the 404 page', async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'No browser involved')
  const missing = await request.get('/this-page-does-not-exist')
  expect(missing.status()).toBe(404)
})

for (const [from, to] of [['/gaming', '/room#gaming'], ['/interests', '/room']]) {
  test(`renamed pages redirect from ${from} to ${to}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'The same in every browser')
    await page.goto(from)
    await expect(page).toHaveURL(to)
  })
}
