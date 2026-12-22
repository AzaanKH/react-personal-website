// The Room's links and cards in a real browser: deep links open a card over its wall,
// closing it drops the object hash, and old URLs land on the right collection.
// (jsdom covers the logic in tests/unit/room*.test.jsx; this covers the native <dialog>,
// focus, and history, which jsdom only imitates.)
import { expect, gotoPage, test } from './support.js'
import interests from '../../src/data/interests.json' with { type: 'json' }

// The 3D scene renders in software here, so the page is slow to answer.
test.beforeEach(() => test.slow())

test('a deep link opens the object card, and closing it drops the hash', async ({ page }) => {
  await gotoPage(page, '/room#ddia')
  const card = page.locator('dialog[open]')
  await expect(card).toBeVisible()
  await expect(card).toContainText('Designing Data-Intensive Applications')

  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  // Closing restores the wall's collection hash (#view-shelf), never the object's.
  await expect(page).toHaveURL(/\/room(#(?!ddia$).*)?$/)
})

test('the Shelf and book card show the same progress only on the current read', async ({ page }) => {
  await gotoPage(page, '/room#view-shelf')
  const feature = page.locator('.shelf-feature')
  await expect(feature).toContainText('42% through')
  await expect(page.locator('.shelf-covers .book-progress')).toHaveCount(0)
  await feature.click()
  const card = page.getByRole('dialog')
  await expect(card.locator('.book-progress')).toHaveText('42% through')
  await card.getByRole('button', { name: 'Close' }).click()
  await page.locator('.shelf-covers button').first().click()
  await expect(card).toBeVisible()
  await expect(card.locator('.book-progress')).toHaveCount(0)
})

test('the Shelf links from favorites to the full TV library and game collections', async ({ page }) => {
  await gotoPage(page, '/room#shelf-movies')
  const shelf = page.locator('.shelf-gallery')
  await expect(shelf.getByRole('heading', { name: 'My favorite movies' })).toBeVisible()
  await expect(shelf.locator('.shelf-covers button')).toHaveCount(3)
  await shelf.getByRole('link', { name: `All ${interests.movies.length} on TV` }).click()
  await expect(page).toHaveURL(/#all-movies$/)
  const library = page.getByRole('region', { name: 'Movies' })
  await expect(library.getByRole('heading', { name: 'Movie library' })).toBeVisible()
  await expect(library.getByRole('link')).toHaveCount(interests.movies.length)
  await library.getByRole('button', { name: /Collapse/ }).click()
  await expect(library.getByRole('link')).toHaveCount(3)
  await page.goBack()
  await expect(page).toHaveURL(/#shelf-movies$/)
  await page.getByRole('button', { name: 'Games', exact: true }).click()
  await expect(shelf.getByRole('heading', { name: 'My favorite games' })).toBeVisible()
  await expect(shelf.getByRole('link', { name: 'Consoles' })).toHaveAttribute('href', '#view-screen')
  await expect(shelf.getByRole('link', { name: 'PC games' })).toHaveAttribute('href', '#gaming')
})

test('a slow renderer shows the lamp, then opens with the forecast already received', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'WebGL startup once in Chromium')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const renderer = Promise.withResolvers()
  await page.route('**/assets/camera-*.js', async route => {
    await renderer.promise
    await route.continue()
  })
  await page.route('**/.netlify/functions/weather', route => route.fulfill({ json: { temp: 80, condition: 'Rain' } }))
  const hint = page.locator('.room-loading')
  const studio = page.locator('.seasonal-studio')
  try {
    await gotoPage(page, '/')
    await expect(studio).toHaveAttribute('data-sky', 'rain')
    await expect(hint).toHaveCSS('opacity', '1')
    await expect(hint.locator('.lamp-light')).toHaveCSS('animation-name', 'none')
  } finally {
    renderer.resolve()
  }
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await expect(studio).toHaveAttribute('data-season', 'summer')
  await expect(hint).toHaveCount(0)
})

test('late weather leaves the live Home camera alone and a reload uses the cache', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'WebGL startup once in Chromium')
  const forecast = Promise.withResolvers()
  const posters = []
  let requests = 0
  page.on('request', request => {
    if (request.url().includes('/room/studio/')) posters.push(request.url())
  })
  await page.route('**/.netlify/functions/weather', async route => {
    requests++
    await route.fulfill({ json: await forecast.promise })
  })
  // The forecast is held until the room is live, which can take more than useWeather's
  // 10s fetch timeout when CI draws WebGL on the CPU; the aborted request then left the
  // sky clear. Let the held request wait instead.
  await page.addInitScript(() => { AbortSignal.timeout = () => new AbortController().signal })
  await gotoPage(page, '/')
  const canvas = page.locator('.model-view canvas.loaded')
  await expect(canvas).toBeVisible({ timeout: 30_000 })
  const studio = page.locator('.seasonal-studio')
  const initial = await studio.getAttribute('data-season')
  await page.locator('.home-card[data-slug=draft-assistant]').click()
  const back = page.getByRole('button', { name: 'Back to room' })
  await expect(back).toBeVisible()
  const first = await canvas.elementHandle()
  const cold = initial === 'summer'
  forecast.resolve({ temp: cold ? 30 : 80, condition: 'Rain' })
  await expect(studio).toHaveAttribute('data-sky', 'rain')
  await expect(studio).toHaveAttribute('data-season', initial)
  await expect(back).toBeVisible()
  expect(await first.evaluate(el => el.isConnected)).toBe(true)

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(canvas).toBeVisible({ timeout: 30_000 })
  await expect(studio).toHaveAttribute('data-season', cold ? 'winter' : 'summer')
  expect(requests).toBe(1)
  expect(posters).toEqual([])
})

test('reloading another page keeps the first Home rotation hint', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Check the WebGL hint once in Chromium')
  await gotoPage(page, '/about')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: 'AK Home' }).click()
  await expect(page.locator('.home-page .model-view[data-peek]')).toBeVisible({ timeout: 30_000 })
})

test('Home and the Room hand one 3D room between them, without the lamp', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'WebGL startup once in Chromium')
  await gotoPage(page, '/')
  const canvas = page.locator('.model-view canvas.loaded')
  await expect(canvas).toBeVisible({ timeout: 30_000 })
  const first = await canvas.elementHandle()
  // Record any loading lamp from here on, however briefly it's in the page.
  await page.evaluate(() => {
    window.lampSeen = false
    new MutationObserver(() => { window.lampSeen ||= Boolean(document.querySelector('.room-loading')) })
      .observe(document.body, { childList: true, subtree: true })
  })
  const nav = page.getByRole('navigation')
  await nav.getByRole('link', { name: 'Room', exact: true }).click()
  await expect(page.locator('.room-page .model-view canvas.loaded')).toBeVisible()
  expect(await first.evaluate(el => Boolean(el.closest('.room-page')))).toBe(true)
  await page.getByRole('link', { name: 'AK Home' }).click()
  await expect(page.locator('.home-page .model-view canvas.loaded')).toBeVisible()
  expect(await first.evaluate(el => Boolean(el.closest('.home-page')))).toBe(true)
  expect(await page.evaluate(() => window.lampSeen)).toBe(false)
})

test('Back closes a card opened from a deep link', async ({ page }) => {
  await gotoPage(page, '/room')
  await page.evaluate(() => { window.location.hash = 'ddia' })
  await expect(page.locator('dialog[open]')).toBeVisible()
  await page.goBack()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
})

test('the Minion duo opens from Keepsakes alongside the original trio', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/room#shelf-keepsakes')
  const duo = page.getByRole('button', { name: 'Minion duo' })
  await expect(duo).toBeVisible()
  const trio = page.getByRole('button', { name: 'Minion trio' })
  await expect(trio).toBeVisible()
  if (isMobile) {
    // A direct visit used to scroll the top shelf under the sticky Room bar.
    const bar = await page.locator('.mobile-room-bar').boundingBox()
    const scene = await page.locator('.model-view').boundingBox()
    expect(scene.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1)
    await duo.tap()
  } else {
    await duo.click()
  }
  const card = page.getByRole('dialog', { name: 'Minion duo' })
  const ready = card.locator('canvas[data-status=ready]')
  const still = card.locator('.room-stage--still img')
  await expect(ready.or(still)).toBeVisible({ timeout: 30_000 })
  await expect(card.getByRole('img')).toHaveAccessibleName(/red lens/)
  if (await ready.isVisible()) {
    await card.getByRole('button', { name: 'Turn right' }).click()
    await card.getByRole('button', { name: 'Reset angle' }).click()
  } else {
    await expect.poll(() => still.evaluate(img => img.naturalWidth)).toBeGreaterThan(0)
    await expect(card.getByRole('button', { name: 'Turn right' })).toHaveCount(0)
  }
  const close = card.getByRole('button', { name: 'Close' })
  if (isMobile) {
    await close.tap()
    await expect(card).toHaveCount(0)
    await expect(duo).toBeFocused()
    await expect(duo).toHaveCSS('outline-style', 'none')
    await expect(duo.locator('.shelf-art')).toHaveCSS('outline-style', 'none')
    await page.keyboard.press('Tab')
    await expect(trio).toBeFocused()
  } else {
    await close.click()
  }
  await expect(page).toHaveURL(/#shelf-keepsakes$/)

  // Keyboard users should still land back on the tile after closing.
  await duo.press('Enter')
  await expect(card).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(duo).toBeFocused()
})

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`the trio respects ${reducedMotion} and can be paused after turning`, async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || isMobile, 'Check the rendered WebGL frames once on Chromium')
    await page.emulateMedia({ reducedMotion })
    await gotoPage(page, '/room#minions')
    const card = page.getByRole('dialog', { name: 'Minion trio' })
    const canvas = card.locator('canvas[data-status=ready]')
    await expect(canvas).toBeVisible({ timeout: 30_000 })
    // Chromium can dither the gradient behind the transparent canvas differently
    // between captures. Give the model a solid backdrop for exact frame comparisons.
    await canvas.evaluate(element => { element.style.background = 'var(--room-bg)' })
    // The top of the canvas sits under the controls. Exclude their focus and
    // hover effects so that only the toys can change the screenshot.
    await page.evaluate(() => document.fonts.ready)
    await canvas.screenshot() // wait for a stable box and the first composited WebGL frame
    const { x, y, width, height } = await canvas.boundingBox()
    const frame = () => page.screenshot({ clip: { x: x + 10, y: y + 30, width: width - 20, height: height - 60 } })
    const idle = reducedMotion === 'no-preference'
    const first = await frame()
    await page.waitForTimeout(600)
    expect((await frame()).equals(first)).toBe(!idle)

    await card.getByRole('button', { name: 'Turn right' }).click()
    await page.waitForTimeout(200)
    const turned = await frame()
    expect(turned.equals(first)).toBe(false)
    if (idle) {
      // The loop sleeps after a manual turn. It must restart without another input.
      await expect.poll(async () => (await frame()).equals(turned), { timeout: 8000 }).toBe(false)
    } else {
      await card.getByRole('button', { name: 'Start rotation' }).click()
      await expect.poll(async () => (await frame()).equals(turned)).toBe(false)
    }
    await card.getByRole('button', { name: 'Pause rotation' }).click()
    await expect(card.getByRole('button', { name: 'Start rotation' })).toBeVisible()
    const paused = await frame()
    await page.waitForTimeout(600)
    expect((await frame()).equals(paused)).toBe(true)
  })
}

test('the shelf pins and labels stay separate on small phones', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The desktop uses different pins')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/room#shelf-keepsakes')
  const shelf = page.locator('.model-view canvas.loaded')
  await expect(shelf).toBeVisible({ timeout: 30_000 })
  for (const [width, height] of [[320, 568], [375, 667], [667, 320]]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('[data-keepsake=minion-duo] .keepsake-label')).toBeVisible()
    await expect(page.locator('[data-keepsake=minions] .keepsake-label')).toBeVisible()
    // ResizeObserver places the buttons after the viewport changes.
    await expect.poll(() => shelf.evaluate(canvas => {
      const frame = canvas.getBoundingClientRect()
      const pins = ['.area-pin[data-wall=books]', '.model-reset', '[data-keepsake=minion-duo]', '[data-keepsake=minions]']
      const boxes = pins.map(selector => {
        const pin = document.querySelector(selector)
        const box = pin.getBoundingClientRect()
        const label = pin.querySelector('.keepsake-label')?.getBoundingClientRect() ?? box
        return {
          selector, left: Math.min(box.left, label.left), right: Math.max(box.right, label.right),
          top: Math.min(box.top, label.top), bottom: Math.max(box.bottom, label.bottom),
        }
      })
      const issues = []
      for (const [i, box] of boxes.entries()) {
        if (box.right <= box.left || box.bottom <= box.top) issues.push(box.selector + ' missing')
        if (box.left < frame.left || box.top < frame.top || box.right > frame.right || box.bottom > frame.bottom) {
          issues.push(box.selector + ' outside shelf')
        }
        for (const other of boxes.slice(i + 1)) {
          if (box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top) {
            issues.push(box.selector + ' overlaps ' + other.selector)
          }
        }
      }
      return issues
    }), { message: `Shelf at ${width} × ${height}` }).toEqual([])
  }
})

test('the old /gaming URL lands on the Room’s games', async ({ page }) => {
  await page.goto('/gaming')
  await expect(page).toHaveURL(/\/room#gaming$/)
  await expect(page.locator('h1')).toHaveCount(1)
})
