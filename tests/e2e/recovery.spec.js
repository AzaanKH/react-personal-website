// The connection drops while a page loads, then comes back. The browser doesn't ask again for a
// script or stylesheet that failed, so the page has to recover by itself (index.html).
import { createServer } from 'node:http'
import { createDistServer } from '../../scripts/serve-dist.js'
import { elementStyles, expect, isChromium, test } from './support.js'

const documents = (page) => {
  const seen = []
  page.on('request', (request) => { if (request.isNavigationRequest()) seen.push(request.url()) })
  return seen
}
// Disabled until React runs.
const expectApp = (page) => expect(page.locator('.theme-switch')).toBeEnabled({ timeout: 15_000 })
const oneProject = (testInfo) => test.skip(testInfo.project.name !== 'desktop-chromium', 'Slow, and the same in every browser')

// A site of its own, whose every connection can be cut.
const cut = test.extend({
  site: async ({}, use) => { // eslint-disable-line no-empty-pattern
    const dist = createDistServer()
    const sockets = new Set()
    const site = { up: true, half: null, asked: [] }
    const server = createServer((req, res) => {
      if (!site.up) return req.socket.destroy()
      site.asked.push(req.url)
      if (!site.half?.test(req.url)) return dist.emit('request', req, res)
      // Starts a file that never finishes.
      res.writeHead(200, { 'Content-Type': 'text/javascript', 'Content-Length': 100_000, 'Cache-Control': 'public, max-age=31536000, immutable' })
      res.write('//'.padEnd(50_000))
    })
    server.on('connection', (socket) => {
      sockets.add(socket)
      socket.on('close', () => sockets.delete(socket))
    })
    site.drop = () => {
      site.up = false
      for (const socket of sockets) socket.destroy()
    }
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    site.url = `http://127.0.0.1:${server.address().port}`
    await use(site)
    site.drop()
    server.close()
  },
  baseURL: async ({ site }, use) => use(site.url),
})

cut('a page works after the whole connection drops part way through', async ({ page, site }) => {
  const loads = documents(page)
  site.half = /\/assets\/index-.*\.js$/
  const started = page.waitForRequest(site.half)
  await page.goto('/about', { waitUntil: 'commit' })
  await started
  await expect(page.locator('h1')).toBeVisible()
  await page.waitForTimeout(500)
  site.drop()
  await page.waitForTimeout(2500)
  site.half = null
  site.up = true
  await expectApp(page)
  expect(loads).toHaveLength(2)
})

// Safari doesn't ask again for these, even in a reload, so the page has to before it reloads.
// Playwright's WebKit may not do the same: check a change here in the iOS Simulator.
cut('Home asks again for every half-loaded script before it reloads', async ({ page, site }) => {
  const loads = documents(page)
  // Preloaded all the same, but not drawn: drawing is slow without a GPU.
  await page.addInitScript(() => { delete window.WebGL2RenderingContext })
  site.half = /\/assets\/(vendor|camera|BufferGeometryUtils)-.*\.js$/
  await page.goto('/', { waitUntil: 'commit' })
  await expect.poll(() => site.asked.filter((url) => site.half.test(url)).length).toBe(3)
  await page.waitForTimeout(500)
  site.drop()
  await page.waitForTimeout(1500)
  const lost = site.half
  site.half = null
  site.asked = []
  site.up = true
  await expectApp(page)
  expect(loads).toHaveLength(2)
  const before = site.asked.slice(0, site.asked.indexOf('/'))
  expect(before.filter((url) => lost.test(url))).toHaveLength(3)
})

// A script that's also preloaded has to be lost twice: the import asks again.
for (const [name, file, times] of [
  ['the app’s script', '**/assets/index-*.js', 1],
  ['a script the app imports', '**/assets/vendor-*.js', 2],
]) {
  test(`the page reloads once after losing ${name}`, async ({ page }) => {
    const loads = documents(page)
    await page.route(file, (route) => route.abort(), { times })
    await page.goto('/about', { waitUntil: 'commit' })
    await expect.poll(() => loads.length).toBe(2)
    await expectApp(page)
  })
}

for (const [what, answer] of [['hangs', () => {}], ['fails', (route) => route.abort()]]) {
  test(`one reload when asking for a script again ${what}`, async ({ page }, testInfo) => {
    oneProject(testInfo)
    const loads = documents(page)
    await page.route('**/assets/index-*.js', (route) => route.abort(), { times: 1 })
    let first = true
    await page.route('**/assets/vendor-*.js', (route) => {
      if (route.request().resourceType() !== 'fetch' || !first) return route.continue()
      first = false
      return answer(route)
    })
    await page.goto('/about', { waitUntil: 'commit' })
    await expect.poll(() => loads.length, { timeout: 20_000 }).toBe(2)
    expect(first).toBe(false)
    await expectApp(page)
    expect(loads).toHaveLength(2)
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

test('a slow load is left alone, even when another request fails', async ({ page }, testInfo) => {
  oneProject(testInfo)
  const loads = documents(page)
  await page.route('**/favicon.svg', (route) => route.abort(), { times: 1 })
  await page.route('**/assets/index-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 9000))
    await route.continue().catch(() => {}) // The page may have gone.
  })
  await page.goto('/about', { waitUntil: 'commit' })
  await expectApp(page)
  expect(loads).toHaveLength(1)
})

test('a file lost late in a slow load asks for one reload', async ({ page }, testInfo) => {
  oneProject(testInfo)
  const loads = documents(page)
  let asked = 0
  await page.route('**/favicon.svg', async (route) => {
    if (route.request().method() === 'HEAD') asked++
    await new Promise((resolve) => setTimeout(resolve, 3000))
    await route.continue().catch(() => {}) // The page may have gone.
  })
  await page.route('**/assets/index-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 5500))
    await route.abort()
  }, { times: 1 })
  await page.goto('/about', { waitUntil: 'commit' })
  await expect.poll(() => loads.length, { timeout: 15_000 }).toBe(2)
  expect(asked).toBe(1)
  await expectApp(page)
})

const lostStyles = (page) => page.locator('body > link[rel="stylesheet"]')

test('a lost stylesheet comes back in place, and nothing else loads again', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const read = async () => {
    await expectApp(page)
    await page.evaluate(() => document.fonts.ready)
    return page.evaluate(elementStyles)
  }
  await page.goto('/about')
  const whole = await read()
  const loads = documents(page)
  const scripts = []
  page.on('request', (request) => { if (request.url().endsWith('.js')) scripts.push(request.url()) })
  await page.route('**/assets/index-*.css', (route) => route.abort(), { times: 1 })
  await page.goto('/about', { waitUntil: 'commit' })
  await page.waitForTimeout(6500)
  expect(loads).toHaveLength(1)
  expect(scripts).toHaveLength(new Set(scripts).size)
  await expect(lostStyles(page)).toHaveCount(0)
  expect(await read()).toEqual(whole)
})

test('the styles come back after a request that never answers', async ({ page }, testInfo) => {
  oneProject(testInfo)
  await page.route('**/assets/index-*.css', (route) => route.abort(), { times: 1 })
  let hung = false
  await page.route('**/favicon.svg', (route) => {
    if (hung || route.request().method() !== 'HEAD') return route.continue()
    hung = true
  })
  await page.goto('/about', { waitUntil: 'commit' })
  await expectApp(page)
  await expect(lostStyles(page)).toHaveCount(0, { timeout: 20_000 })
  expect(hung).toBe(true)
})

test('a lost stylesheet never costs a message written once React runs', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The same on a phone, through its menu')
  await page.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Blocked', 'SecurityError') } }))
  const loads = documents(page)
  const back = Promise.withResolvers()
  await page.route('**/assets/index-*.css', (route) => route.abort(), { times: 1 })
  await page.route('**/favicon.svg', async (route) => {
    await back.promise
    await route.continue()
  })
  await page.goto('/contact', { waitUntil: 'commit' })
  await expectApp(page)
  await page.getByLabel('Message').fill('Hello there')
  await page.locator('#site-links a[href="/about"]').click()
  await expect(page.getByLabel('Message')).toHaveCount(0)
  back.resolve()
  await page.waitForTimeout(6500)
  expect(loads).toHaveLength(1)
  await expect(lostStyles(page)).toHaveCount(0)
  await page.goBack()
  await expect(page.getByLabel('Message')).toHaveValue('Hello there')
})

for (const [order, scriptWaits, stylesWait] of [
  ['the stylesheet, then the script', () => 700, 0],
  ['the script, then the stylesheet', () => 0, 700],
  ['the script once the stylesheet is back', (page) => expect(lostStyles(page)).toHaveCount(0), 0],
  // WebKit leaves a half-loaded script like this when the connection drops.
  ['the stylesheet, while the script never answers', () => new Promise(() => {}), 0],
]) {
  test(`one reload after losing ${order}`, async ({ page }, testInfo) => {
    const loads = documents(page)
    const failed = []
    await page.exposeFunction('noteFailed', (tag) => failed.push(tag))
    await page.addInitScript(() => addEventListener('error', (event) => window.noteFailed(event.target.tagName), true))
    const lose = (file, wait) => page.route(file, async (route) => {
      const ready = wait(page)
      await (typeof ready === 'number' ? new Promise((resolve) => setTimeout(resolve, ready)) : ready)
      await route.abort()
    }, { times: 1 })
    await lose('**/assets/index-*.js', scriptWaits)
    await lose('**/assets/index-*.css', () => stylesWait)
    await page.goto('/about', { waitUntil: 'commit' })
    await expect.poll(() => loads.length, { timeout: 15_000 }).toBe(2)
    await expectApp(page)
    // A script that never answers reports nothing.
    // Chromium holds the script back until the stylesheet is settled, so it always reports that first.
    expect(failed).toEqual(stylesWait && !isChromium(testInfo) ? ['SCRIPT', 'LINK'] : order.includes('never') ? ['LINK'] : ['LINK', 'SCRIPT'])
    expect(await lostStyles(page).evaluate((link) => link.sheet.cssRules.length)).toBeGreaterThan(0)
    expect(loads).toHaveLength(2)
  })
}

// Holds the app's script back until `start`, which can lose it instead.
const holdApp = async (page) => {
  const held = Promise.withResolvers()
  let first = true
  await page.route('**/assets/index-*.js', async (route) => {
    const lose = first && await held.promise
    first = false
    await (lose ? route.abort() : route.continue())
  })
  return { start: () => held.resolve(false), lose: () => held.resolve(true) }
}

test('never reloads a contact form someone is writing in', async ({ page }) => {
  const loads = documents(page)
  const app = await holdApp(page)
  await page.goto('/contact', { waitUntil: 'commit' })
  await page.getByLabel('Name').fill('Ada')
  app.lose()
  await page.waitForResponse((response) => response.request().method() === 'HEAD')
  await page.waitForTimeout(1000)
  expect(loads).toHaveLength(1)
  await expect(page.getByLabel('Name')).toHaveValue('Ada')
})

test('never reloads a contact form someone starts writing in while the scripts load again', async ({ page }) => {
  const loads = documents(page)
  await page.route('**/assets/index-*.js', (route) => route.abort(), { times: 1 })
  const written = Promise.withResolvers()
  await page.route('**/assets/vendor-*.js', async (route) => {
    if (route.request().resourceType() === 'fetch') await written.promise
    await route.continue()
  })
  const again = page.waitForRequest((request) => request.resourceType() === 'fetch' && request.url().includes('/vendor-'))
  await page.goto('/contact', { waitUntil: 'commit' })
  await again
  await page.getByLabel('Name').fill('Ada')
  written.resolve()
  await page.waitForTimeout(1500)
  expect(loads).toHaveLength(1)
  await expect(page.getByLabel('Name')).toHaveValue('Ada')
})

test('React keeps a contact form scrolled to the field someone is writing in', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Fits a desktop screen')
  const app = await holdApp(page)
  await page.goto('/contact', { waitUntil: 'commit' })
  await page.getByLabel('Message').fill('Hello there')
  const main = page.locator('#main')
  const top = await main.evaluate((element) => {
    element.scrollTop = 150
    return element.scrollTop
  })
  expect(top).toBeGreaterThan(50)
  app.start()
  await expectApp(page)
  await expect(page.getByLabel('Message')).toBeFocused()
  expect(await main.evaluate((element) => element.scrollTop)).toBe(top)
})

for (const styles of ['', ' when its styles were lost']) {
  test(`React carries on from a contact form someone is writing in${styles}`, async ({ page }) => {
    const loads = documents(page)
    if (styles) await page.route('**/assets/index-*.css', (route) => route.abort())
    const app = await holdApp(page)
    await page.goto('/contact', { waitUntil: 'commit' })
    await page.getByLabel('Email').fill('ada@example.com')
    const message = page.getByLabel('Message')
    await message.fill('Hello there')
    await message.evaluate((field) => field.setSelectionRange(5, 5))
    app.start()
    await expectApp(page)
    await expect(message).toHaveValue('Hello there')
    await expect(message).toBeFocused()
    await page.keyboard.type(', you')
    await expect(message).toHaveValue('Hello, you there')
    await expect(page.getByLabel('Email')).toHaveValue('ada@example.com')
    expect(loads).toHaveLength(1)
  })
}

// The menu also works before React, from the same inline script. Opened there, it must not stop
// the page from recovering, or come out of it stuck.
test('a phone menu opened before the app starts closes with the reload', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The menu is a phone’s')
  const loads = documents(page)
  const app = await holdApp(page)
  await page.goto('/about', { waitUntil: 'commit' })
  const menu = page.getByRole('button', { name: 'Menu' })
  await menu.tap()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  const first = page.locator('#site-links a').first()
  await expect(first).toBeFocused()
  app.lose()
  await expect.poll(() => loads.length).toBe(2)
  await expectApp(page)
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#site-links')).toBeHidden()
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)
  await expect(page.locator('.site-header')).toHaveCount(1)
  await expect(page.locator('h1')).toHaveCount(1)
  expect(await page.locator('#main').evaluate((main) => {
    main.scrollTop = 200
    return getComputedStyle(main).overflowY === 'hidden' ? 0 : main.scrollTop
  })).toBeGreaterThan(0)
  await menu.tap()
  await expect(first).toBeFocused()
  await menu.tap()
  await expect(page.locator('#site-links')).toBeHidden()
})
