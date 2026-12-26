// The connection drops while a page loads, then comes back. A file that was lost isn't asked for
// again by the browser, so the page has to recover by itself (index.html).
import { expect, test } from './support.js'

// A script that's also preloaded has to be lost twice: the import asks again.
const LOST = [
  ['the app’s script', '**/assets/index-*.js', 1],
  ['a script the app imports', '**/assets/vendor-*.js', 2],
  ['the stylesheet', '**/assets/index-*.css', 1],
]

const documents = (page) => {
  const seen = []
  page.on('request', (request) => { if (request.isNavigationRequest()) seen.push(request.url()) })
  return seen
}

for (const [name, file, times] of LOST) {
  test(`the page reloads once after losing ${name}`, async ({ page }) => {
    const loads = documents(page)
    await page.route(file, (route) => route.abort(), { times })
    await page.goto('/about', { waitUntil: 'commit' })
    await expect.poll(() => loads.length).toBe(2)
    // Disabled until React runs.
    await expect(page.locator('.theme-switch')).toBeEnabled()
  })
}

const GONE = { status: 404, contentType: 'text/html', body: 'Not found' }
const LOGIN = { status: 200, contentType: 'text/html', body: '<h1>Sign in to the Wi-Fi</h1>' }
for (const [name, file, answer, most] of [
  ['a deploy lost a script the app imports', '**/assets/vendor-*.js', GONE, 2],
  ['a deploy lost the app’s script', '**/assets/index-*.js', GONE, 2],
  ['a Wi-Fi login page answers', '**/favicon.svg', LOGIN, 1],
]) {
  test(`no reload loop when ${name}`, async ({ page }) => {
    const loads = documents(page)
    // Its scripts are lost, as a browser reports an error for a login page in their place.
    if (answer === LOGIN) await page.route('**/assets/*.js', (route) => route.abort())
    await page.route(file, (route) => route.fulfill(answer))
    await page.goto('/about', { waitUntil: 'commit' })
    await expect.poll(() => loads.length).toBe(most)
    await page.waitForTimeout(4000)
    expect(loads).toHaveLength(most)
    await expect(page.locator('h1')).toBeVisible()
  })
}

test('never reloads a contact form someone is writing in', async ({ page }) => {
  const loads = documents(page)
  const lost = Promise.withResolvers()
  await page.route('**/assets/index-*.js', async (route) => {
    await lost.promise
    await route.abort()
  })
  await page.goto('/contact', { waitUntil: 'commit' })
  await page.getByLabel('Name').fill('Ada')
  lost.resolve()
  await page.waitForResponse((response) => response.request().method() === 'HEAD')
  await page.waitForTimeout(1000)
  expect(loads).toHaveLength(1)
  await expect(page.getByLabel('Name')).toHaveValue('Ada')
})

// The menu also works before React, from the other inline script. Opened there, it must not stop
// the page from recovering, or come out of it stuck.
test.describe('with the phone menu opened before the app starts', () => {
  test.beforeEach(({ isMobile }) => test.skip(!isMobile, 'The menu is a phone’s'))

  const openMenu = async (page, path) => {
    const app = Promise.withResolvers()
    let failed = false
    await page.route(/\/assets\/index-.*\.js$/, async (route) => {
      const lose = await app.promise
      if (!lose || failed) return route.continue()
      failed = true
      await route.abort()
    })
    await page.goto(path, { waitUntil: 'commit' })
    const menu = page.getByRole('button', { name: 'Menu' })
    await menu.tap()
    await expect(menu).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('#site-links a').first()).toBeFocused()
    return { menu, start: app.resolve }
  }
  const expectWhole = async (page) => {
    await expect(page.locator('.site-header')).toHaveCount(1)
    await expect(page.locator('h1')).toHaveCount(1)
    expect(await page.evaluate(() => {
      const main = document.querySelector('#main')
      main.scrollTop = 200
      return getComputedStyle(main).overflowY === 'hidden' ? 0 : main.scrollTop
    })).toBeGreaterThan(0)
  }

  test('a reload closes it, and it works again', async ({ page }) => {
    const loads = documents(page)
    const { menu, start } = await openMenu(page, '/about')
    start(true)
    await expect.poll(() => loads.length).toBe(2)
    await expect(page.locator('.theme-switch')).toBeEnabled()
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('#site-links')).toBeHidden()
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)
    await expectWhole(page)
    await menu.tap()
    await expect(page.locator('#site-links a').first()).toBeFocused()
    await menu.tap()
    await expect(page.locator('#site-links')).toBeHidden()
  })

  test('it stays open while the room recovers in place', async ({ page }) => {
    const loads = documents(page)
    await page.route('**/assets/RoundedBoxGeometry-*.js', (route) => route.abort(), { times: 1 })
    const { menu, start } = await openMenu(page, '/room')
    start(false)
    await expect(page.locator('.model-view canvas.loaded')).toBeAttached({ timeout: 30_000 })
    expect(loads).toHaveLength(1)
    await expect(menu).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('#site-links a').first()).toBeFocused()
    await menu.tap()
    await expect(page.locator('#site-links')).toBeHidden()
    await expectWhole(page)
  })
})

// Safari never asks again for a module whose own import was lost (studio/loadCamera.js), so
// the lost file here is one the 3D code imports.
test('the room and its shelf recover in place', async ({ page }, testInfo) => {
  test.skip(!['desktop-chromium', 'iphone-webkit'].includes(testInfo.project.name), 'Draws the room once per engine')
  const lost = ['**/assets/RoundedBoxGeometry-*.js', '**/assets/shelfModels-*.js', '**/seattle-cap-shelf.glb', '**/batman-begins.jpg']
  for (const file of lost) await page.route(file, (route) => route.abort(), { times: 1 })
  let loads = 0
  page.on('request', (request) => { if (request.isNavigationRequest()) loads++ })
  const arrived = ['seattle-cap-shelf.glb', 'batman-begins.jpg'].map((name) =>
    page.waitForEvent('requestfinished', { predicate: (request) => request.url().endsWith(name), timeout: 45_000 }))
  await page.goto('/', { waitUntil: 'commit' })
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await Promise.all(arrived)
  expect(loads).toBe(1)
})

test('a post whose text was lost loads it again', async ({ page }) => {
  await page.route('**/assets/how-my-portfolio-became-a-room-*.js', (route) => route.abort(), { times: 2 })
  await page.goto('/blog/how-my-portfolio-became-a-room', { waitUntil: 'commit' })
  await expect(page.locator('.theme-switch')).toBeEnabled()
  await expect(page.locator('article h2').first()).toBeVisible()
})
