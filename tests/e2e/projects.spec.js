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

test('a project in the Room opens on its screen, plays, and Back returns to its row', async ({ page }) => {
  test.slow()
  await gotoPage(page, '/room#desk-projects')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  const row = page.locator('[data-project=paxos]')
  await row.click()
  const title = page.getByRole('heading', { level: 2, name: 'Paxos Replicated State Machine' })
  await expect(title).toBeFocused()
  await expect(page).toHaveURL(/#paxos$/)
  // Its screen and the way on are both in view, on phones too.
  await expect(page.locator('.model-stage')).toBeInViewport({ ratio: .9 })
  await expect(page.getByRole('link', { name: 'Read case study' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible()
  await expectNoSidewaysScroll(page, 'an open project')

  await page.getByRole('link', { name: 'Read case study' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paxos Replicated State Machine')
  await page.goBack()
  await expect(title).toBeFocused()
  await page.goBack()
  await expect(row).toBeFocused()
  await expect(page).toHaveURL(/#desk-projects$/)
})

// Short windows, with Safari's bars taken off. The left monitor's picture reaches from .17 to
// .67 of the scene's width below its top (framing.js), and must be all there, clear of Replay.
// Paxos and Start/Sit have the most words.
for (const slug of ['paxos', 'start-sit']) {
  test(`${slug}, open, fits short phones`, async ({ page }, testInfo) => {
    test.skip(!isPhone(testInfo), 'Phones only')
    test.slow()
    await page.setViewportSize({ width: 375, height: 548 })
    await gotoPage(page, `/room#${slug}`)
    await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
    for (const [width, height] of [[375, 548], [390, 664], [402, 681]]) {
      await page.setViewportSize({ width, height })
      // ResizeObserver lays the scene out again after the size changes.
      await expect(async () => {
        await expect(page.getByRole('link', { name: 'Read case study' })).toBeInViewport({ ratio: 1, timeout: 1000 })
        const scene = await page.locator('.model-view').boundingBox()
        const seen = await page.locator('.model-stage').boundingBox()
        const replay = await page.getByRole('button', { name: 'Replay' }).boundingBox()
        expect(scene.y + scene.width * 0.17, `${width}x${height}`).toBeGreaterThanOrEqual(replay.y + replay.height - 1)
        expect(scene.y + scene.width * 0.67, `${width}x${height}`).toBeLessThanOrEqual(seen.y + seen.height + 1)
      }).toPass({ timeout: 10_000 })
    }
  })
}

// Home once its dots are out and the room is still. Each test starts here rather than after
// another's movement: without a GPU (CI) the room takes many seconds to settle.
async function homeWithDots(page) {
  await gotoPage(page, '/')
  const dot = page.locator('.home-ping[data-wall=monitor]')
  await expect(dot).toHaveAttribute('data-state', 'dot', { timeout: 40_000 })
  return async () => {
    const box = await dot.boundingBox()
    return { x: box.x + box.width / 2, y: box.y + box.height - 13 }
  }
}

// The dots answer a mouse, which each engine handles once: Chromium on the desktop layout,
// WebKit on the phone's.
const oncePerEngine = (testInfo) => test.skip(!['desktop-chromium', 'iphone-webkit'].includes(testInfo.project.name), 'Once in each engine')

test('a dot in the room opens its project', async ({ page }, testInfo) => {
  oncePerEngine(testInfo)
  test.slow()
  const { x, y } = await (await homeWithDots(page))()
  await page.mouse.click(x, y)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Fantasy Draft Assistant')
})

test('a drag that starts on a dot turns the room', async ({ page }, testInfo) => {
  oncePerEngine(testInfo)
  test.slow()
  const centre = await homeWithDots(page)
  const { x, y } = await centre()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 90, y, { steps: 12 })
  await page.mouse.up()
  await expect.poll(async () => Math.abs((await centre()).x - x)).toBeGreaterThan(5)
  await expect(page.locator('.home-page')).not.toHaveAttribute('data-open')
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

// App's `initial={false}` skipped this animation when the project was the first page opened.
test('Trace fills the current step’s bar on a page opened directly', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'The same in every browser')
  await gotoPage(page, '/projects/draft-assistant')
  await page.getByRole('button', { name: 'Play steps' }).click()
  const filled = await page.locator('.arch-step-fill').first().evaluate((bar) => (
    bar.getBoundingClientRect().width / bar.parentElement.getBoundingClientRect().width
  ))
  expect(filled).toBeLessThan(0.5)
})

test('Home shows its projects without scrolling', async ({ page }, testInfo) => {
  test.slow()
  await gotoPage(page, '/')
  if (!isPhone(testInfo)) {
    // At 1440x900 the room's wall starts 38% of the way across, beside the intro.
    const textEnds = await page.locator('.home-intro').evaluate((intro) => {
      const range = document.createRange()
      range.selectNodeContents(intro)
      return Math.max(...[...range.getClientRects()].map((line) => line.right)) / innerWidth
    })
    expect(textEnds).toBeLessThan(0.36)
  }
  await expect(page.locator('.home-card').last()).toBeInViewport({ ratio: 1 })
  const hidden = await page.locator('#main').evaluate((main) => main.scrollHeight - main.clientHeight)
  expect(hidden).toBeLessThanOrEqual(1)
})

// This checks where things end up, so reduced motion skips the flights: without a GPU (CI)
// drawing them takes longer than the test is allowed.
test('on a phone on its side, an open project stays clear of its controls', async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), 'Phones only')
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const sizes = [{ width: 874, height: 291 }, { width: 667, height: 325 }]
  await page.setViewportSize(sizes[0])
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  const box = (selector) => page.locator(selector).boundingBox()
  const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
  for (const size of sizes) {
    await page.setViewportSize(size)
    // The name is below the header, and the cards are below the buttons.
    await expect(async () => {
      expect((await box('h1')).y).toBeGreaterThanOrEqual((await box('header')).height)
      expect(overlap(await box('.home-words .home-keys'), await box('.home-cards'))).toBe(false)
    }, `${size.width}x${size.height}`).toPass({ timeout: 10_000 })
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

test('the picture under the cursor leaves the page once it has faded', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'Needs a mouse')
  await gotoPage(page, '/projects')
  const preview = page.locator('.hover-preview')
  const shown = page.locator('.hover-preview[data-on]')
  const row = page.locator('[data-preview=paxos]')
  await row.hover({ position: { x: 200, y: 20 } })
  await expect(shown).toContainText('Decided')
  // Back before it's gone: it stays, past when the first exit would have removed it.
  await page.mouse.move(2, 2)
  await row.hover({ position: { x: 240, y: 20 } })
  await page.waitForTimeout(500)
  await expect(shown).toBeVisible()
  // It used to stay on the page, unseen, with its picture still animating.
  await page.mouse.move(2, 2)
  await expect(preview).toHaveCount(0)
})

// Endless animations that repaint every frame, or that nobody can see. `opacity` and the
// transforms are the compositor's, which leaves the page itself idle.
const wastedAnimations = (page) => page.evaluate(() => document.getAnimations()
  .filter(({ effect, playState }) => playState === 'running' && effect.getTiming().iterations === Infinity)
  .filter(({ effect }) => !effect.target.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    || effect.getKeyframes().flatMap(Object.keys).some((name) => (
      !['offset', 'computedOffset', 'easing', 'composite', 'opacity', 'transform', 'translate', 'rotate', 'scale'].includes(name))))
  .map(({ animationName, effect }) => `${animationName} on ${effect.target.getAttribute('class')}`))

test('the Paxos lights change without repainting the page', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'The same in every browser')
  await gotoPage(page, '/projects/paxos')
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0)
  expect(await wastedAnimations(page)).toEqual([])
})

test('Contact’s spinner turns only while a message is being sent', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'The same in every browser')
  const answer = Promise.withResolvers()
  await page.route('**/api/contact', async (route) => {
    await answer.promise
    await route.fulfill({ json: { ok: true } })
  })
  await gotoPage(page, '/contact')
  const send = page.locator('button[type=submit]')
  const spinner = () => send.evaluate((button) => button.getAnimations({ subtree: true })
    .find(({ animationName }) => animationName === 'spin')?.playState)
  await expect(send).toBeVisible()
  expect(await wastedAnimations(page)).toEqual([])
  await page.getByLabel('Name').fill('Ada Lovelace')
  await page.getByLabel('Email').fill('ada@example.com')
  await page.getByLabel('Message').fill('Testing the button.')
  await send.click()
  await expect.poll(spinner).toBe('running')
  answer.resolve()
  await expect(page.getByText(/your message was sent/i)).toBeVisible()
  await expect.poll(spinner).not.toBe('running')
})
