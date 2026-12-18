// The Room's links and cards in a real browser: deep links open a card over its wall,
// closing it drops the object hash, and old URLs land on the right collection.
// (jsdom covers the logic in tests/unit/room*.test.jsx; this covers the native <dialog>,
// focus, and history, which jsdom only imitates.)
import { expect, gotoPage, test } from './support.js'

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
