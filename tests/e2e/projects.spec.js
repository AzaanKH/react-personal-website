// The projects on Home and /projects in a real browser: where Back lands, and which kind of
// picture a row shows. All three depend on scrolling, media queries or CSS animations.
import { expect, expectNoSidewaysScroll, gotoPage, isPhone, test } from './support.js'

test('a card on Home opens its project in the room, and Back returns to the card', async ({ page }) => {
  test.slow() // Home draws the 3D room
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  const card = page.locator('.home-card[data-slug=notchrouter]')
  await card.click()
  const title = page.getByRole('heading', { level: 2, name: /Mac’s notch/ })
  await expect(title).toBeFocused()
  await expect(title).toBeInViewport({ ratio: 1 })
  await expect(page).toHaveURL(/\/$/)
  await expectNoSidewaysScroll(page, 'the open notch')

  // Back from the case study lands on the project it was opened from.
  await page.getByRole('link', { name: 'Read case study' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('NotchRouter')
  await page.goBack()
  await expect(title).toBeFocused()

  await page.getByRole('button', { name: 'Draft Assistant' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Fantasy Draft Assistant')
  await expect(page.getByRole('button', { name: 'NotchRouter' })).toBeInViewport({ ratio: 1 })
  await page.goBack()
  await expect(page.locator('.home-card[data-slug=draft-assistant]')).toBeFocused()
  await expect(page.locator('.home-card[data-slug=draft-assistant]')).toBeInViewport({ ratio: 1 })
})

test('Home shows its projects without scrolling', async ({ page }) => {
  test.slow()
  await gotoPage(page, '/')
  await expect(page.locator('.home-card').last()).toBeInViewport({ ratio: 1 })
  const hidden = await page.locator('#main').evaluate((main) => main.scrollHeight - main.clientHeight)
  expect(hidden).toBeLessThanOrEqual(1)
})

test('on a phone on its side, an open project stays clear of its controls', async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), 'Phones only')
  test.slow()
  for (const size of [{ width: 874, height: 291 }, { width: 667, height: 325 }]) {
    await page.setViewportSize(size)
    await gotoPage(page, '/')
    await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
    const box = (selector) => page.locator(selector).boundingBox()
    const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    // The name is below the header, and the cards are below the buttons.
    expect((await box('h1')).y).toBeGreaterThanOrEqual((await box('header')).height)
    expect(overlap(await box('.home-words .home-keys'), await box('.home-cards'))).toBe(false)
    for (const [slug, panel] of [['draft-assistant', '.home-panel'], ['notchrouter', '.home-notch']]) {
      await page.locator(`.home-card[data-slug=${slug}]`).click()
      const back = page.getByRole('button', { name: 'Back to room' })
      await expect(back).toBeInViewport({ ratio: 1 })
      await expect(page.locator(panel).getByRole('button')).toBeInViewport({ ratio: 1 })
      await expect(async () => {
        expect(overlap(await box('.home-back'), await box(panel))).toBe(false)
      }).toPass()
      await back.click()
      await expect(back).toBeHidden()
    }
  }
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
