// What each URL serves before and while the page starts: its HTML, first paint and theme.
// layout.spec.js loads every page and checks the result.
import { PAGES, expect, test } from './support.js'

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

// iOS Safari runs the app without waiting for a stylesheet in <body>. Started early, React swapped
// the page for one whose styles hadn't arrived: the Room showed as plain text for a moment.
test('text shows before the stylesheet arrives, and the app starts after it', async ({ page }) => {
  const css = Promise.withResolvers()
  await page.route('**/assets/index-*.css', async route => {
    await css.promise
    await route.continue()
  })
  const app = page.waitForEvent('requestfinished', request => /\/assets\/index-.*\.js$/.test(request.url()))
  const button = page.locator('.theme-switch')
  try {
    await page.goto('/about', { waitUntil: 'commit' })
    await expect.poll(() => page.evaluate(() => performance.getEntriesByName('first-contentful-paint').length)).toBe(1)
    await app
    // Long enough for the app to run and draw, if nothing held it back.
    await page.waitForTimeout(1000)
    await expect(button).toBeDisabled()
  } finally {
    css.resolve()
  }
  await expect(button).toBeEnabled()
})

// Box and computed styles, ::before and ::after too, for one of each kind of element (the same
// tag and classes in the same kind of parent). Screenshots won't do:
// Linux draws small monospace text a pixel up or down from one load to the next.
function elementStyles() {
  // A running animation's value depends on when it's read. Which one runs is still compared.
  document.getAnimations().forEach((animation) => animation.cancel())
  const names = [...getComputedStyle(document.body)]
  const styles = (element, pseudo) => {
    const computed = getComputedStyle(element, pseudo)
    if (pseudo && computed.content === 'none') return {}
    return Object.fromEntries(names.map((name) => [name, computed.getPropertyValue(name)]))
  }
  const seen = new Set()
  const kind = (element) => `${element?.tagName}.${element?.getAttribute('class')}`
  return [document.documentElement, document.body, ...document.querySelectorAll('#root *')]
    // The lamp is on a timer, and a picture's size can wait for its file.
    .filter((element) => !element.closest('.room-loading, img'))
    .filter((element) => {
      const key = `${kind(element.parentElement)} > ${kind(element)}`
      return !seen.has(key) && seen.add(key)
    })
    .map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return {
        name: `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}`,
        styles: { box: [x, y, width, height].join(), ...styles(element) },
        before: styles(element, '::before'),
        after: styles(element, '::after'),
      }
    })
}

// vite/criticalCss.js picks the styles that go in each page's HTML. A rule it wrongly leaves
// out shows here as an element that changes when the whole stylesheet lands.
test('the styles in each page’s HTML draw it as the whole stylesheet does', async ({ page, isMobile }, testInfo) => {
  test.skip(!testInfo.project.name.includes('chromium'), 'The same rules in every browser')
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: isMobile ? 'dark' : 'light' })
  await page.addInitScript(() => localStorage.removeItem('v8-theme'))
  await page.route('**/*.js', (route) => route.abort())
  const read = async (path) => {
    await page.goto(path, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    return page.evaluate(elementStyles)
  }
  const whole = new Map()
  for (const { path } of PAGES) whole.set(path, await read(path))
  await page.route('**/assets/index-*.css', (route) => route.abort())
  for (const { path } of PAGES) {
    const inline = await read(path)
    const different = whole.get(path).flatMap((element, i) => ['styles', 'before', 'after'].flatMap((part) =>
      Object.keys({ ...element[part], ...inline[i]?.[part] })
        .filter((name) => element[part][name] !== inline[i]?.[part][name])
        .map((name) => `${element.name} ${part}: ${name} is ${inline[i]?.[part][name]}, not ${element[part][name]}`)))
    expect(different.slice(0, 10), `${path} changes when the stylesheet arrives`).toEqual([])
  }
})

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

// A phone gets the desktop's HTML, and the app then draws its own layout (mobileRoom.css).
test('Home’s HTML on a phone puts things where the app does', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone-chromium', 'The same rules in every browser')
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const places = () => page.evaluate(() => Object.fromEntries(
    ['h1', '.home-intro a', '.model-view', '.room-directory h2', '[data-project=paxos]'].map((selector) => {
      const { x, y } = document.querySelector(selector).getBoundingClientRect()
      return [selector, [x, y]]
    })))
  for (const [width, height] of [[390, 664], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height })
    await page.route('**/*.js', (route) => route.abort())
    await page.goto('/', { waitUntil: 'load' })
    const before = await places()
    await page.unroute('**/*.js')
    await page.goto('/', { waitUntil: 'load' })
    await page.locator('.mobile-room').waitFor()
    const after = await places()
    for (const [selector, place] of Object.entries(after)) {
      place.forEach((at, i) => expect(Math.abs(at - before[selector][i]), `${selector} at ${width}px`).toBeLessThanOrEqual(4))
    }
  }
})

test('unknown paths get the 404 page', async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'No browser involved')
  const missing = await request.get('/this-page-does-not-exist')
  expect(missing.status()).toBe(404)
})
