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

test('the old /gaming URL lands on the Room’s games', async ({ page }) => {
  await page.goto('/gaming')
  await expect(page).toHaveURL(/\/room#gaming$/)
  await expect(page.locator('h1')).toHaveCount(1)
})
