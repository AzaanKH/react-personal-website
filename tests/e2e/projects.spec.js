// The projects on Home and /projects in a real browser: where Back lands, and which kind of
// picture a row shows. All three depend on scrolling, media queries or CSS animations.
import { expect, expectNoSidewaysScroll, gotoPage, isPhone, test } from './support.js'

test('a project opens in the room, and Back returns to its row on Home', async ({ page }, testInfo) => {
  test.slow() // Home draws the 3D room
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  // On a phone the rows are one tap further, behind the room's Projects label.
  const phone = isPhone(testInfo)
  const list = phone ? '.room-projects' : '.room-directory'
  if (phone) await page.locator('.wall-label[data-wall=desk]').click()
  const row = page.locator(`${list} [data-project=notchrouter]`)
  await row.click()
  const title = page.getByRole('heading', { level: 2, name: 'NotchRouter' })
  await expect(title).toBeFocused()
  await expect(title).toBeInViewport({ ratio: 1 })
  await expect(page).toHaveURL(/#notchrouter$/)
  await expectNoSidewaysScroll(page, 'an open project')

  // Back from the case study lands on the project it was opened from.
  await page.getByRole('link', { name: 'How I built it' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('NotchRouter')
  await page.goBack()
  await expect(title).toBeFocused()

  // The next project replaces it, so one more Back is the list again.
  await page.getByRole('button', { name: 'Start/Sit' }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Start/Sit Predictor')
  await page.goBack()
  const next = page.locator(`${list} [data-project=start-sit]`)
  await expect(next).toBeFocused()
  await expect(next).toBeInViewport({ ratio: 1 })
  await expect(page).toHaveURL(phone ? /#projects$/ : /:\d+\/$/)
})

test('a project in the close-up opens on its screen, plays, and Back returns to its row', async ({ page }) => {
  test.slow()
  await gotoPage(page, '/#projects')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  const row = page.locator('[data-project=paxos]')
  await row.click()
  const title = page.getByRole('heading', { level: 2, name: 'Paxos Replicated State Machine' })
  await expect(title).toBeFocused()
  await expect(page).toHaveURL(/#paxos$/)
  // Its screen and the way on are both in view, on phones too.
  await expect(page.locator('.model-stage')).toBeInViewport({ ratio: .9 })
  await expect(page.getByRole('link', { name: 'How I built it' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible()
  await expectNoSidewaysScroll(page, 'an open project')

  await page.getByRole('link', { name: 'How I built it' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paxos Replicated State Machine')
  await page.goBack()
  await expect(title).toBeFocused()
  await page.goBack()
  await expect(row).toBeFocused()
  await expect(page).toHaveURL(/#projects$/)
})

// Short windows, with Safari's bars taken off. The left monitor's picture reaches from .17 to
// .67 of the scene's width below its top (framing.js), and must be all there, clear of Replay.
// Paxos and Start/Sit have the most words.
for (const slug of ['paxos', 'start-sit']) {
  test(`${slug}, open, fits short phones`, async ({ page }, testInfo) => {
    test.skip(!isPhone(testInfo), 'Phones only')
    test.slow()
    await page.setViewportSize({ width: 375, height: 548 })
    await gotoPage(page, `/#${slug}`)
    await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
    for (const [width, height] of [[375, 548], [390, 664], [402, 681]]) {
      await page.setViewportSize({ width, height })
      // ResizeObserver lays the scene out again after the size changes.
      await expect(async () => {
        await expect(page.getByRole('link', { name: 'How I built it' })).toBeInViewport({ ratio: 1, timeout: 1000 })
        const scene = await page.locator('.model-view').boundingBox()
        const seen = await page.locator('.model-stage').boundingBox()
        const replay = await page.getByRole('button', { name: 'Replay' }).boundingBox()
        expect(scene.y + scene.width * 0.17, `${width}x${height}`).toBeGreaterThanOrEqual(replay.y + replay.height - 1)
        expect(scene.y + scene.width * 0.67, `${width}x${height}`).toBeLessThanOrEqual(seen.y + seen.height + 1)
      }).toPass({ timeout: 10_000 })
    }
  })
}

// The screens can be pressed as well as their labels. Each engine handles that once: a mouse
// in Chromium on the desktop layout, a finger in WebKit on the phone's.
test('a screen in the room opens its project, and a drag across it turns the room', async ({ page }, testInfo) => {
  test.skip(!['desktop-chromium', 'iphone-webkit'].includes(testInfo.project.name), 'Once in each engine')
  test.slow()
  const phone = isPhone(testInfo)
  await gotoPage(page, '/#projects')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  const label = page.locator('.wall-label[data-wall=screen-paxos]')
  await expect(label).toHaveAttribute('data-state', 'name')
  // Its label hangs from the bottom of the screen, whose middle is this far above it.
  const middle = async () => {
    const box = await label.boundingBox()
    const { width } = await page.locator('.model-view').boundingBox()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 - width * .1 }
  }
  const { x, y } = await middle()
  if (!phone) {
    await page.mouse.move(x, y)
    await expect(label).toHaveAttribute('data-state', 'open')
    await expect(page.locator('[data-project=paxos]')).toHaveCount(1)
    await page.mouse.down()
    await page.mouse.move(x + 90, y, { steps: 12 })
    await page.mouse.up()
    await expect.poll(async () => Math.abs((await middle()).x - x)).toBeGreaterThan(5)
    await expect(page).toHaveURL(/#projects$/)
    await page.getByRole('button', { name: 'Reset view' }).click()
    await expect.poll(async () => Math.abs((await middle()).x - x)).toBeLessThan(2)
    await page.mouse.click(x, y)
  } else await page.touchscreen.tap(x, y)
  await expect(page).toHaveURL(/#paxos$/)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Paxos Replicated State Machine')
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

test('Home shows the room and all its projects without scrolling', async ({ page }, testInfo) => {
  test.skip(isPhone(testInfo), 'room.spec.js checks phones')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/')
  for (const [width, height] of [[1440, 900], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('.room-directory [data-project=paxos]')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.model-toolbar')).toBeInViewport({ ratio: 1 })
  }
})

test('on a phone on its side, an open project stays clear of its controls', async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), 'Phones only')
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 874, height: 291 })
  await gotoPage(page, '/#draft-assistant')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  for (const [width, height] of [[874, 291], [667, 325]]) {
    await page.setViewportSize({ width, height })
    // The scene and the words sit side by side under the bar, with the way on in view.
    await expect(async () => {
      const [bar, scene, words] = await Promise.all(['.mobile-room-bar', '.model-stage', '.room-project'].map(at => page.locator(at).boundingBox()))
      expect(scene.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1)
      expect(words.x).toBeGreaterThanOrEqual(scene.x + scene.width)
      await expect(page.getByRole('link', { name: 'How I built it' })).toBeInViewport({ ratio: .5, timeout: 1000 })
    }, `${width}x${height}`).toPass({ timeout: 10_000 })
  }
  await page.getByRole('button', { name: 'Projects' }).click()
  await expect(page.locator('.mobile-collection [data-project=draft-assistant]')).toBeFocused()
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
