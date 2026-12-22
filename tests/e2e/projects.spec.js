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

test('a dot in the room opens its project, and a drag from it turns the room', async ({ page }) => {
  test.slow()
  await gotoPage(page, '/')
  const dot = page.locator('.home-ping[data-wall=monitor]')
  await expect(dot).toHaveAttribute('data-state', 'dot', { timeout: 40_000 })
  const centre = async () => {
    const box = await dot.boundingBox()
    return { x: box.x + box.width / 2, y: box.y + box.height - 13 }
  }
  const from = await centre()
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 90, from.y, { steps: 12 })
  await page.mouse.up()
  await expect.poll(async () => Math.abs((await centre()).x - from.x)).toBeGreaterThan(5)
  await expect(page.locator('.home-page')).not.toHaveAttribute('data-open')

  // Clicking where it is now, once the room has settled.
  let last
  await expect.poll(async () => {
    const { x } = await centre()
    const settled = x === last
    last = x
    return settled
  }).toBe(true)
  const to = await centre()
  await page.mouse.click(to.x, to.y)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Fantasy Draft Assistant')
})

test('Back and Forward return to where each page was scrolled', async ({ page }) => {
  await page.setViewportSize({ width: page.viewportSize().width, height: 420 })
  await gotoPage(page, '/projects')
  const main = page.locator('#main')
  const scrollTop = () => main.evaluate((element) => element.scrollTop)
  const row = page.locator('main li a').last()
  await row.scrollIntoViewIfNeeded()
  const left = await scrollTop()
  expect(left).toBeGreaterThan(100)
  await row.click()
  await expect(page).toHaveURL(/\/projects\/.+/)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  // A link opens a page at its top.
  expect(await scrollTop()).toBe(0)
  await main.evaluate((element) => { element.scrollTop = 260 })
  await page.goBack()
  await expect(page).toHaveURL(/\/projects$/)
  await expect.poll(scrollTop).toBe(left)
  await page.goForward()
  await expect(page).toHaveURL(/\/projects\/.+/)
  await expect.poll(scrollTop).toBe(260)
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
