// The projects on Home and /projects in a real browser: where Back lands, and which kind of
// picture a row shows. All three depend on scrolling, media queries or CSS animations.
import { expect, gotoPage, isPhone, test } from './support.js'

test('Back from a project returns to its picture on Home', async ({ page }) => {
  test.slow() // Home draws the 3D room
  await gotoPage(page, '/')
  const feature = page.locator('.home-feature').nth(1)
  await feature.click()
  await expect(page).toHaveURL(/\/projects\/notchrouter$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('NotchRouter')

  await page.goBack()
  await expect(feature).toBeFocused()
  await expect(feature.getByRole('heading')).toBeInViewport()

  // A link to Home is a new visit: it starts at the top.
  await feature.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('NotchRouter')
  await page.getByRole('link', { name: 'AK Home' }).click()
  await expect(page.locator('.home-feature').first()).toBeAttached()
  await expect.poll(() => page.locator('#main').evaluate((main) => main.scrollTop)).toBe(0)
})

test('a narrow window shows pictures in the rows, not under the cursor', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'Needs a mouse')
  await page.setViewportSize({ width: 580, height: 800 })
  await gotoPage(page, '/projects')
  const row = page.locator('[data-preview]').first()
  await expect(row.locator('.project-thumb')).toBeVisible()
  await row.hover()
  await expect(page.locator('.hover-preview')).toHaveCount(0)

  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(row.locator('.project-thumb')).toBeHidden()
  await row.hover({ position: { x: 200, y: 20 } })
  await expect(page.locator('.hover-preview[data-on]')).toBeVisible()
})

test('the pictures in the rows hold still', async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), 'Phones and tablets show them')
  await gotoPage(page, '/projects')
  await expect(page.locator('.project-thumb').last()).toBeVisible()
  const looping = await page.evaluate(() => document.getAnimations()
    .filter((animation) => animation.effect.getTiming().iterations === Infinity)
    .map((animation) => animation.effect.target.className))
  expect(looping).toEqual([])
})
