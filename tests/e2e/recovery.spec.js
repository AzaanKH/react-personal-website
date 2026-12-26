// The connection drops while a page loads, then comes back. A file that was lost isn't asked for
// again by the browser, so the page has to recover by itself (index.html).
import { expect, test } from './support.js'

// A script that's also preloaded has to be lost twice: the import asks again.
const LOST = [
  ['the app’s script', '**/assets/index-*.js', 1],
  ['a script the app imports', '**/assets/vendor-*.js', 2],
  ['the stylesheet', '**/assets/index-*.css', 1],
]

for (const [name, file, times] of LOST) {
  test(`the page recovers after losing ${name}`, async ({ page }) => {
    await page.route(file, (route) => route.abort(), { times })
    await page.goto('/about', { waitUntil: 'commit' })
    // Disabled until React runs.
    await expect(page.locator('.theme-switch')).toBeEnabled()
    // Set once the stylesheet is here too. The count is cleared, so the next drop can reload again.
    await expect.poll(() => page.evaluate(() => window.appLoaded && sessionStorage.getItem('reloads'))).toBeNull()
  })
}

test('text typed before the app starts survives the reload, and a slow start', async ({ page }) => {
  let requests = 0
  const app = Promise.withResolvers()
  await page.route('**/assets/index-*.js', async (route) => {
    if (requests++ === 0) await route.abort()
    else {
      await app.promise
      await route.continue()
    }
  })
  await page.goto('/contact', { waitUntil: 'commit' })
  await page.getByLabel('Name').fill('Ada')
  await expect.poll(() => requests).toBe(2)
  await page.getByLabel('Message').fill('Hello')
  app.resolve()
  await expect(page.locator('.theme-switch')).toBeEnabled()
  await expect(page.getByLabel('Name')).toHaveValue('Ada')
  await expect(page.getByLabel('Message')).toHaveValue('Hello')
})

for (const [storage, most] of [['working', 4], ['blocked', 2]]) {
  test(`a file that is gone for good loads the page ${most} times with storage ${storage}`, async ({ page }) => {
    if (storage === 'blocked') {
      await page.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Blocked', 'SecurityError') } }))
    }
    let loads = 0
    page.on('request', (request) => { if (request.isNavigationRequest()) loads++ })
    await page.route('**/assets/index-*.js', (route) => route.fulfill({ status: 404, body: '' }))
    await page.goto('/about', { waitUntil: 'commit' })
    await expect.poll(() => loads).toBe(most)
    await page.waitForTimeout(4000)
    expect(loads).toBe(most)
  })
}
