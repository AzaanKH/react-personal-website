// The Room's links and cards in a real browser: deep links open a card over its wall,
// closing it drops the object hash, and old URLs land on the right collection.
// (jsdom covers the logic in tests/unit/room*.test.jsx; this covers the native <dialog>,
// focus, and history, which jsdom only imitates.)
import { expect, gotoPage, test, watchShifts } from './support.js'
import interests from '../../src/data/interests.json' with { type: 'json' }

// The 3D scene renders in software here, so the page is slow to answer.
test.beforeEach(() => test.slow())

test('a deep link opens the object card, and closing it or Back drops the hash', async ({ page }) => {
  await gotoPage(page, '/room#ddia') // the room's address before it was Home
  const card = page.locator('dialog[open]')
  await expect(card).toBeVisible()
  await expect(card).toContainText('Designing Data-Intensive Applications')

  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  // Closing restores the wall's collection hash (#view-shelf), never the object's.
  await expect(page).toHaveURL(/:\d+\/#view-shelf$/)

  await page.evaluate(() => { window.location.hash = 'ddia' })
  await expect(card).toBeVisible()
  await page.goBack()
  await expect(card).toHaveCount(0)
})

test('a returning visitor sees the saved Steam shelves first, and new ones move nothing', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Counts layout shifts, which only Chromium reports')
  // None are in the new answer: a game that changes place in its row counts as a shift too.
  const old = [{ appid: 2379780, name: 'Balatro', playtime_2weeks: 60, playtime_forever: 600 }, { appid: 504230, name: 'Celeste', playtime_2weeks: 30, playtime_forever: 300 }]
  await page.addInitScript(watchShifts)
  await page.addInitScript((games) => {
    // The app gives up on Steam after 10s, and drawing the 3D on a slow machine can take longer.
    AbortSignal.timeout = () => new AbortController().signal
    const timestamp = Date.now() - 26 * 60 * 60 * 1000
    for (const endpoint of ['recent', 'games']) localStorage.setItem(`steam_cache_${endpoint}`, JSON.stringify({ data: { response: { games } }, timestamp }))
  }, old)
  // Steam answers only once the saved shelves have been seen.
  let answer
  const held = new Promise((resolve) => { answer = resolve })
  await page.route('**/api/steam?*', async (route) => {
    await held
    return route.continue()
  })

  await gotoPage(page, '/#gaming')
  const games = page.locator('#gaming')
  // My PC games, the third shelf, isn't Steam's.
  const shelves = games.locator('.mobile-posters').filter({ hasNotText: 'My PC games' })
  await expect(shelves.getByRole('link', { name: 'Celeste' })).toHaveCount(2)
  await page.waitForTimeout(500)
  await page.evaluate(() => { window.__shifts = [] })

  answer()
  await expect(shelves.getByRole('link', { name: 'ELDEN RING' })).toHaveCount(2)
  await page.waitForTimeout(500)
  // The right-aligned status counts for a hair as its words change. A shelf that moves, 0.03.
  const shifts = await page.evaluate(() => window.__shifts)
  expect(shifts.reduce((sum, shift) => sum + shift.value, 0), JSON.stringify(shifts)).toBeLessThan(0.001)
})

// Positions, not layout shifts: those leave out what moves just after a tap or a scroll. The
// date, the time, "Refreshing" and the notice each wrapped the header at their own widths.
for (const [width, textSize] of [[390, '100%'], [402, '100%'], [390, '130%'], [1280, '100%']]) {
  test(`the PC games shelves stay put whatever the header says, at ${width}px and ${textSize} text`, async ({ page, isMobile }) => {
    test.skip(isMobile !== width < 700, 'Phone widths on phones, the side panel on desktop')
    const now = new Date('2026-07-02T11:30:00-07:00')
    const games = (...names) => ({ games: names.map((name, index) => ({ appid: 900000 + index, name, playtime_2weeks: 60, playtime_forever: 600 - index })) })
    await page.setViewportSize({ width, height: 800 })
    await page.clock.setFixedTime(now)
    await page.addInitScript(([response, timestamp, size]) => {
      AbortSignal.timeout = () => new AbortController().signal
      for (const endpoint of ['recent', 'games']) localStorage.setItem(`steam_cache_${endpoint}`, JSON.stringify({ data: { response }, timestamp }))
      document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = size })
    }, [games('Celeste', 'Balatro'), now.getTime() - 26 * 60 * 60 * 1000, textSize])
    let release
    const hold = () => new Promise((resolve) => { release = resolve })
    let held = hold()
    await page.route('**/api/steam?*', async (route) => {
      const answer = await held
      const endpoint = new URL(route.request().url()).searchParams.get('endpoint')
      if (answer === 'fail' && endpoint === 'games') return route.fulfill({ status: 504, json: { error: 'Steam API timed out' } })
      const response = endpoint === 'profile' ? { players: [{}] } : games('Hades', 'Tunic')
      return route.fulfill({ json: { response, _metadata: { timestamp: now.toISOString() } } })
    })

    await gotoPage(page, '/#gaming')
    const section = page.locator('#gaming')
    const status = section.getByRole('status')
    const tops = () => section.evaluate((element) => {
      const from = element.getBoundingClientRect().top
      return [...element.querySelectorAll('.mobile-posters')].map((shelf) => shelf.getBoundingClientRect().top - from)
    })
    await expect(status).toHaveText('Updated Jul 1')
    await page.evaluate(() => document.fonts.ready)
    const before = await tops()
    expect(before).toHaveLength(3)

    release()
    await expect(status).toHaveText(/^Updated 11:30\sAM$/)
    expect.soft(await tops(), 'fresh answers').toEqual(before)

    held = hold()
    await section.getByRole('button', { name: 'Refresh' }).click()
    await expect(status).toHaveText('Refreshing Steam data…')
    expect.soft(await tops(), 'refreshing').toEqual(before)

    release('fail')
    await expect(status).toContainText('could not be loaded')
    expect.soft(await tops(), 'the failure notice').toEqual(before)
  })
}

// What a shelf draws can change its height: a lone game has its own layout, a title can take two
// lines, and with no games there's no shelf.
const LONG = 'The Lord of the Rings: The Battle for Middle-earth'
for (const [change, saved, fresh] of [
  ['one game becomes three', ['Celeste'], ['Hades', LONG, 'Tunic']],
  ['two games become one', ['Celeste', 'Balatro'], ['Hades']],
  ['titles get longer', ['Celeste', 'Balatro'], [LONG, 'Tunic']],
  ['none are left', ['Celeste', 'Balatro'], []],
  ['the only one goes', ['Celeste'], []],
]) {
  test(`the saved PC games shelves stay put when ${change}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Phones and the desktop panel share the layout')
    const games = (names) => ({ games: names.map((name, index) => ({ appid: 900000 + index, name, playtime_2weeks: 60, playtime_forever: 600 - index })) })
    await page.addInitScript(([recent, library]) => {
      AbortSignal.timeout = () => new AbortController().signal
      const save = (endpoint, response) => localStorage.setItem(`steam_cache_${endpoint}`, JSON.stringify({ data: { response }, timestamp: Date.now() - 26 * 60 * 60 * 1000 }))
      save('recent', recent)
      save('games', library)
    }, [games(saved), games(['Celeste'])])
    let answer
    const held = new Promise((resolve) => { answer = resolve })
    await page.route('**/api/steam?*', async (route) => {
      await held
      const endpoint = new URL(route.request().url()).searchParams.get('endpoint')
      const response = { profile: { players: [{}] }, recent: games(fresh), games: games(['Portal', 'Tunic']) }[endpoint]
      return route.fulfill({ json: { response, _metadata: { timestamp: new Date().toISOString() } } })
    })

    await gotoPage(page, '/#gaming')
    const section = page.locator('#gaming')
    const tops = () => section.evaluate((element) => [...element.querySelectorAll('.mobile-posters')]
      .map((shelf) => [shelf.querySelector('h4').textContent, shelf.getBoundingClientRect().top - element.getBoundingClientRect().top]))
    await expect(section.getByRole('link', { name: 'Celeste' }).first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const before = await tops()
    expect(before).toHaveLength(3)

    answer()
    await expect(section.getByRole('link', { name: 'Portal' })).toBeVisible()
    expect(await tops()).toEqual(before)
    const recent = section.locator('.mobile-posters').filter({ hasText: 'Recently played' })
    await expect(recent.getByRole('link', { name: 'Balatro' })).toHaveCount(0)
    await expect(recent.getByTitle('No games to show')).toHaveCount(fresh.length ? 0 : 1)
  })
}

test('the PC games header fits a small phone at twice the text size', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A phone width')
  await page.setViewportSize({ width: 320, height: 800 })
  await page.route('**/api/steam?*', (route) => route.fulfill({ status: 504, json: { error: 'Steam API timed out' } }))
  await page.addInitScript(() => {
    for (const endpoint of ['recent', 'games']) localStorage.setItem(`steam_cache_${endpoint}`, JSON.stringify({ data: { response: { games: [{ appid: 900000, name: 'Celeste', playtime_forever: 60 }] } }, timestamp: Date.now() - 26 * 60 * 60 * 1000 }))
    document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%' })
  })
  await gotoPage(page, '/#gaming')
  const section = page.locator('#gaming')
  await expect(section.getByRole('status')).toContainText('could not be loaded')
  const [right, edge] = await section.evaluate((element) => [element.querySelector('[role=status] + button').getBoundingClientRect().right, element.getBoundingClientRect().right])
  expect(right).toBeLessThanOrEqual(edge)
})

// The card on top changes in place: positions, for a saved visit and a first one.
for (const visit of ['returning', 'first']) {
  test(`the PC games card switches between playing and played without moving anything, on a ${visit} visit`, async ({ page }) => {
    const LONG_GAME = `${LONG} II Anniversary Edition With Every Expansion`
    const library = [
      { appid: 900001, name: 'Portal', playtime_2weeks: 60, playtime_forever: 900, rtime_last_played: Date.parse('2025-03-04T12:00:00Z') / 1000 },
      { appid: 900002, name: 'Tunic', playtime_2weeks: 60, playtime_forever: 800, rtime_last_played: Date.parse('2025-05-06T12:00:00Z') / 1000 },
    ]
    await page.addInitScript(([games, returning]) => {
      AbortSignal.timeout = () => new AbortController().signal
      if (returning) for (const endpoint of ['recent', 'games']) localStorage.setItem(`steam_cache_${endpoint}`, JSON.stringify({ data: { response: { games } }, timestamp: Date.now() - 26 * 60 * 60 * 1000 }))
    }, [library, visit === 'returning'])
    let release
    let held
    const hold = () => { held = new Promise((resolve) => { release = resolve }) }
    hold()
    await page.route('**/api/steam?*', async (route) => {
      const { player, games = library } = await held
      const endpoint = new URL(route.request().url()).searchParams.get('endpoint')
      if (endpoint === 'profile' && !player) return route.fulfill({ status: 504, json: { error: 'Steam API timed out' } })
      return route.fulfill({ json: { response: endpoint === 'profile' ? { players: [player] } : { games }, _metadata: { timestamp: new Date().toISOString() } } })
    })

    await gotoPage(page, '/#gaming')
    const section = page.locator('#gaming')
    const card = section.locator('[data-activity]')
    const boxes = () => section.evaluate((element) => [element.querySelector('[data-activity]'), ...element.querySelectorAll('.mobile-posters')].map((node) => {
      const box = node.getBoundingClientRect()
      return [box.top - element.getBoundingClientRect().top, box.height]
    }))
    const refresh = async (answer) => {
      hold()
      await section.getByRole('button', { name: 'Refresh' }).click()
      await expect(section.getByRole('status')).toHaveText('Refreshing Steam data…')
      release(answer)
    }
    const playing = { player: { gameid: '900009', gameextrainfo: LONG_GAME } }

    if (visit === 'returning') await expect(card).toContainText('Tunic')
    else await expect(section.getByLabel('Loading Steam data')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    let before = await boxes()

    release(playing)
    await expect(card).toContainText('Now playing')
    await expect(card).toContainText(LONG_GAME)
    const live = await boxes()
    // A first visit has only the skeleton where the shelves will be.
    expect.soft(live[0], 'the card, once the answers land').toEqual(before[0])
    if (visit === 'returning') expect.soft(live, 'played to playing').toEqual(before)
    before = live

    await refresh({ player: {} })
    await expect(card).not.toContainText('Now playing')
    await expect(card).toContainText(LONG_GAME)
    expect.soft(await boxes(), 'playing to played').toEqual(before)

    await refresh({})
    await expect(section.getByRole('status')).toContainText('could not be loaded')
    await expect(card).not.toContainText('Now playing')
    expect.soft(await boxes(), 'the profile fails').toEqual(before)

    if (visit === 'first') return
    await refresh({ player: {}, games: [] })
    await expect(section.getByRole('status')).not.toContainText('Refreshing')
    expect.soft(await boxes(), 'no games at all').toEqual(before)
    await expect(section.getByTitle('No games to show')).toHaveCount(2)
  })
}

// Its picture shows beside the title where there's room. It can be slow, fail, or change with the game.
test.describe('the picture in the PC games card', () => {
  const art = (name) => ({ header: `https://shared.akamai.steamstatic.com/${name}.jpg` })
  const PORTAL = { appid: 900001, name: 'Portal', art: art('portal'), playtime_2weeks: 60, playtime_forever: 900, rtime_last_played: Date.parse('2025-03-04T12:00:00Z') / 1000 }

  // Steam and each picture answer once released by name; a picture can be told to fail.
  async function openCard(page, size) {
    const state = { player: {} }
    const gates = {}
    const gate = (name) => (gates[name] ??= Promise.withResolvers())
    await page.setViewportSize(size)
    await page.route('https://shared.akamai.steamstatic.com/*.jpg', async (route) => {
      const ok = await gate(new URL(route.request().url()).pathname.slice(1, -4)).promise
      return ok
        ? route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215"><rect width="460" height="215"/></svg>' })
        : route.fulfill({ status: 404, body: '' })
    })
    await page.route('**/api/steam?*', async (route) => {
      await gate('steam').promise
      const profile = route.request().url().includes('endpoint=profile')
      return route.fulfill({ json: { response: profile ? { players: [state.player] } : { games: [PORTAL] }, _metadata: { timestamp: new Date().toISOString() } } })
    })
    await page.addInitScript(() => { AbortSignal.timeout = () => new AbortController().signal })
    await gotoPage(page, '/#gaming')
    const section = page.locator('#gaming')
    const card = section.locator('[data-activity]')
    await expect(card).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    return {
      state, section, card,
      release: (name, ok = true) => gate(name).resolve(ok),
      loaded: () => expect.poll(() => card.locator('img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0),
      // The card's height, its title's left edge, and the shelves' tops.
      place: () => section.evaluate((element) => {
        const from = element.getBoundingClientRect()
        const box = (selector) => element.querySelector(selector).getBoundingClientRect()
        return {
          height: box('[data-activity]').height,
          title: box('[data-activity] .display-heading').left - from.left,
          shelves: [...element.querySelectorAll('.mobile-posters')].map((shelf) => shelf.getBoundingClientRect().top - from.top),
        }
      }),
    }
  }

  for (const [width, height] of [[844, 390], [740, 360]]) {
    for (const ok of [true, false]) {
      test(`moves nothing at ${width}x${height} when it ${ok ? 'arrives late' : 'fails'}`, async ({ page, isMobile }) => {
        test.skip(!isMobile, 'A phone held sideways')
        const { card, release, loaded, place } = await openCard(page, { width, height })
        const loading = await place()
        release('steam')
        await expect(card).toContainText('Portal')
        const before = await place()
        expect.soft(before, 'the loading card').toMatchObject({ height: loading.height, title: loading.title })
        release('portal', ok)
        if (ok) await loaded()
        else await expect(card.locator('img:visible')).toHaveCount(0)
        expect(await place()).toEqual(before)
      })
    }
  }

  test('keeps the title in place on a tablet when the game changes', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'A tablet held sideways')
    const { state, section, card, release, loaded, place } = await openCard(page, { width: 1180, height: 820 })
    release('steam')
    release('portal')
    await expect(card).toContainText('Portal')
    await loaded()
    const before = await place()
    const play = async (player) => {
      state.player = player
      await section.getByRole('button', { name: 'Refresh' }).click()
      await expect(card).toContainText(player.gameextrainfo)
    }

    await play({ gameid: '900002', gameextrainfo: 'Tunic', gameart: art('tunic') })
    expect.soft(await place(), 'while the next picture loads').toEqual(before)
    release('tunic')
    await loaded()
    expect.soft(await place(), 'once it has').toEqual(before)

    await play({ gameid: '900003', gameextrainfo: 'Celeste', gameart: art('celeste') })
    release('celeste', false)
    await expect(card.locator('img:visible')).toHaveCount(0)
    expect.soft(await place(), 'after one that fails').toEqual(before)

    await play({ gameextrainfo: 'Not on Steam' })
    expect(await place(), 'with no picture to ask for').toEqual(before)
  })
})

test('the PC games card keeps its size when Steam has nothing to say', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phones and the desktop panel share the layout')
  let release
  const held = new Promise((resolve) => { release = resolve })
  await page.route('**/api/steam?*', async (route) => {
    await held
    return route.fulfill({ json: { response: {} } })
  })
  await page.addInitScript(() => { AbortSignal.timeout = () => new AbortController().signal })
  await gotoPage(page, '/#gaming')
  const card = page.locator('[data-activity]')
  await expect(card).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const size = () => card.evaluate((element) => [element.offsetTop, element.offsetHeight])
  const before = await size()
  release()
  await expect(card).toContainText('No recent games to show')
  expect(await size()).toEqual(before)
})

// The next two follow words and links, the same in every browser, and phones draw the least.
test('the Shelf and book card show the same progress only on the current read', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone-chromium', 'The same in every browser')
  await gotoPage(page, '/#view-shelf')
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

test('the Shelf links from favorites to the full TV library and game collections', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone-chromium', 'The same in every browser')
  await gotoPage(page, '/#shelf-movies')
  const shelf = page.locator('.shelf-gallery')
  await expect(shelf.getByRole('heading', { name: 'The Dark Knight trilogy' })).toBeVisible()
  await expect(shelf.locator('[data-group=movies] button')).toHaveCount(3)
  await shelf.getByRole('link', { name: `All ${interests.movies.length} movies` }).click()
  await expect(page).toHaveURL(/#all-movies$/)
  const library = page.getByRole('region', { name: 'Movies' })
  await expect(library.getByRole('heading', { name: 'Movie library' })).toBeVisible()
  await expect(library.getByRole('link')).toHaveCount(interests.movies.length)
  await library.getByRole('button', { name: /Collapse/ }).click()
  await expect(library.getByRole('link')).toHaveCount(3)
  await page.goBack()
  await expect(page).toHaveURL(/#shelf-movies$/)
  await expect(page.getByRole('button', { name: 'Favorites', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(shelf.getByRole('heading', { name: 'Games I love' })).toBeVisible()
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
  await page.locator('.room-directory [data-project=draft-assistant]').click()
  const back = page.getByRole('button', { name: 'Back to projects' })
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
  // The swing lasts under two seconds, which a slow machine can spend between two looks at it.
  await page.evaluate(() => {
    window.swung = 0
    new MutationObserver(changes => { window.swung += changes.filter(({ target }) => target.matches('.model-view[data-peek]')).length })
      .observe(document.body, { subtree: true, attributeFilter: ['data-peek'] })
  })
  await page.getByRole('link', { name: 'AK Home' }).click()
  // It starts once Home's first frames are drawn, which can take CI more than 30 seconds.
  await expect.poll(() => page.evaluate(() => window.swung), { timeout: 90_000 }).toBe(1)
})

test('the map’s labels: named after the swing, opened by the mouse, and dragged to turn the room', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Mouse only, once in Chromium')
  // What the Desk's label looked like while it was a dot. Without a graphics card the names
  // can be out before a check from here gets an answer, so the page keeps the record.
  await page.addInitScript(() => {
    window.dots = new Set()
    const look = () => {
      const label = document.querySelector('.wall-label[data-wall=desk][data-state=dot] .scene-label[data-small]')
      if (label) window.dots.add(`${getComputedStyle(label).opacity} ${getComputedStyle(label).scale}`)
      requestAnimationFrame(look)
    }
    look()
  })
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  // As drawn: a transparent or shrunken label still counts as visible to Playwright.
  const drawn = (wall, part) => page.locator(`.wall-label[data-wall=${wall}] .scene-label${part}`).evaluate(el => {
    const { opacity, scale, transform } = getComputedStyle(el)
    return [opacity, scale === 'none' ? '1' : scale, transform].join(' ')
  })
  const [small, full] = ['[data-small]', ':not([data-small])']
  const shown = '1 1 none'
  for (const wall of ['window', 'shelf', 'desk', 'screen', 'notebook']) {
    await expect.poll(() => drawn(wall, small), { timeout: 15_000 }).toBe(shown)
    expect(await drawn(wall, full)).toBe('0 0.4 none')
  }
  expect(await page.evaluate(() => [...window.dots])).toEqual(['0 0'])
  const desk = page.locator('.wall-label[data-wall=desk]')
  const shelf = page.locator('.wall-label[data-wall=shelf]')
  await shelf.hover()
  await expect(shelf).toHaveAttribute('data-state', 'open')
  await expect.poll(() => drawn('shelf', full)).toBe(shown)
  await expect.poll(() => drawn('shelf', small)).toBe('0 1 none')
  await expect(page.locator('.wall-label[data-state=open]')).toHaveCount(1)

  await page.mouse.move(2, 2)
  const before = await desk.boundingBox()
  await page.mouse.move(before.x + 12, before.y + 22)
  await page.mouse.down()
  // One long move, which leaves the label at once.
  await page.mouse.move(before.x + 130, before.y + 22)
  await expect(desk).toHaveCSS('opacity', '0')
  await page.mouse.up()
  await expect(desk).toHaveCSS('opacity', '1')
  await expect.poll(async () => Math.abs((await desk.boundingBox()).x - before.x)).toBeGreaterThan(20)
  await expect(page).toHaveURL(/:\d+\/$/)

  // Picking one fades them rather than cutting them off, on the Shelf too.
  await page.getByRole('button', { name: 'Reset view' }).click()
  await expect(shelf).toHaveCSS('opacity', '1')
  await shelf.click()
  await expect(shelf).toHaveCSS('transition-property', 'opacity, visibility')
  await expect(shelf).toHaveCSS('visibility', 'hidden')
})

test('both layouts, and a visit after another page, hand on one 3D room without the lamp', async ({ page }, testInfo) => {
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
  // Across the phone breakpoint, as turning a small tablet does.
  const { width, height } = page.viewportSize()
  await page.setViewportSize({ width: 700, height })
  await expect(page.locator('.mobile-room canvas.loaded')).toBeVisible()
  expect(await first.evaluate(el => Boolean(el.closest('.mobile-room')))).toBe(true)
  await page.setViewportSize({ width, height })
  await expect(page.locator('.mobile-room')).toHaveCount(0)
  await expect(canvas).toBeVisible()
  // Out through the notebook to the blog: coming back should restore the same room.
  await page.locator('.wall-label[data-wall=notebook]').click()
  await page.getByRole('button', { name: 'Blog', exact: true }).click()
  await expect(page).toHaveURL(/#blog$/)
  await page.getByRole('link', { name: 'All posts' }).click()
  await expect(page).toHaveURL(/\/blog$/)
  await expect(canvas).toHaveCount(0)
  await page.getByRole('link', { name: 'AK Home' }).click()
  await expect(canvas).toBeVisible()
  expect(await first.evaluate(el => el.isConnected)).toBe(true)
  expect(await page.evaluate(() => window.lampSeen)).toBe(false)
})

test('the room has the space, and what is around it stays in view', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/')
  const main = page.locator('#main')
  const scene = page.locator('.model-view')
  if (isMobile) {
    // From edge to edge on a tall phone, with the page no wider for it. Everything Home offers is
    // in view, down to the résumé, on a short one too.
    const { width } = page.viewportSize()
    const resume = page.locator('.room-directory').getByRole('link', { name: 'View résumé' })
    for (const height of [900, 740, 664, 553]) {
      await page.setViewportSize({ width, height })
      await expect.poll(async () => Math.round((await scene.boundingBox()).width)).toBe(width)
      // The labels follow the room to its new size a frame later.
      await expect.poll(() => main.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0)
      await expect(resume, `The résumé at ${height}px`).toBeInViewport({ ratio: .99 })
    }
    // One tap on Projects shows all five, under their screens.
    await page.setViewportSize({ width, height: 664 })
    const projects = page.locator('.wall-label[data-wall=desk]')
    await projects.tap()
    await expect(page.locator('.room-projects [data-project]')).toHaveCount(5)
    await expect(page.locator('.room-projects [data-project]').last()).toBeInViewport({ ratio: .99 })
    await page.locator('.mobile-back').tap()
    await expect(projects).toBeVisible()
    // A finger's width each, the room's controls too.
    const small = await page.locator('.room-directory :is(a, button), .model-toolbar button, .wall-label').evaluateAll(all => all
      .filter(element => element.checkVisibility({ visibilityProperty: true }))
      .filter(element => element.offsetHeight < 44 || element.offsetWidth < 44).map(element => element.textContent))
    expect(small).toEqual([])
    return
  }
  // Going closer or inside once scrolled this row under the header.
  const resume = page.locator('.room-guide .room-resume')
  const guide = page.getByRole('button', { name: 'Show me around' })
  for (const target of ['.wall-label[data-wall=screen]', '.clay-back', '.enter-room']) {
    await page.locator(target).click()
    await expect(resume).toBeInViewport({ ratio: 1 })
    await expect(guide).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.model-toolbar')).toBeInViewport({ ratio: 1 })
    expect(await main.evaluate(element => element.scrollTop)).toBe(0)
  }
})

test('a new style comes down over the old one, and leaves nothing behind', async ({ page }) => {
  // The first style's shaders are compiled before it comes down, or it stalled and then jumped.
  await page.addInitScript(() => {
    window.late = 0
    const { prototype } = WebGL2RenderingContext
    const { linkProgram } = prototype
    prototype.linkProgram = function (program) {
      if (document.querySelector('.look-before')) window.late++
      linkProgram.call(this, program)
    }
  })
  // The shelf's models bring shaders of their own, whenever they arrive.
  await page.route('**/room/models/*', () => {})
  await gotoPage(page, '/')
  await expect(page.locator('canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (window.wiped || !document.querySelector('.look-before')) return
      window.wiped = true
      window.covered = getComputedStyle(document.querySelector('canvas.loaded')).clipPath
    }).observe(document.body, { childList: true, subtree: true })
  })
  await page.locator('.look-button').click()
  await page.getByRole('radio', { name: 'Blueprint' }).check({ force: true })
  await expect.poll(() => page.evaluate(() => window.wiped)).toBe(true)
  await expect(page.locator('.look-before, [data-wiping]')).toHaveCount(0, { timeout: 15_000 })
  // The new style was out of sight until its turn, and is all in sight after it.
  expect(await page.evaluate(() => window.covered)).toBe('inset(0px 0px 100%)')
  await expect(page.locator('canvas.loaded')).toHaveCSS('clip-path', 'none')
  expect(await page.evaluate(() => window.late), 'Shaders compiled during the wipe').toBe(0)
  // Changing again before the last one is down ends on the last one chosen.
  for (const name of ['Storybook', 'Clay']) await page.getByRole('radio', { name }).check({ force: true })
  await expect(page.locator('.seasonal-studio')).toHaveAttribute('data-look', 'clay')
  await expect(page.locator('.look-before, [data-wiping]')).toHaveCount(0, { timeout: 15_000 })
  await expect(page.locator('canvas.loaded')).toHaveCSS('clip-path', 'none')
  // Every area can still be reached.
  await expect(page.locator('.room-areas .wall-label[hidden]')).toHaveCount(0)
})

test('leaving an area returns the focus to its label', async ({ page, isMobile }) => {
  test.skip(isMobile, 'A phone puts it on the heading')
  // From the close-up, where the label is out of sight until the camera is on its way back.
  // In a small window: CI draws the flight on its CPU.
  await page.setViewportSize({ width: 1000, height: 560 })
  await gotoPage(page, '/#view-notebook')
  await expect(page.locator('canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await page.locator('.clay-back').press('Enter')
  await expect(page.locator('.room-areas [data-wall=notebook]')).toBeFocused({ timeout: 40_000 })
})

test('the Minion duo opens from Keepsakes alongside the original trio', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/#shelf-keepsakes')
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
  const ready = card.locator('.room-stage-canvas[data-status=ready]')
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

test('3D cards share one WebGL context, and a lost one is replaced for the next card', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'The same in every browser')
  await page.addInitScript(() => {
    const seen = new Set()
    const { getContext } = HTMLCanvasElement.prototype
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      const context = getContext.call(this, type, ...rest)
      if (type === 'webgl2' && context) seen.add(context)
      window.__contexts = seen.size
      return context
    }
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/#shelf-keepsakes')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  const contexts = () => page.evaluate(() => window.__contexts)
  const room = await contexts()
  const canvas = page.locator('dialog .room-stage canvas')
  const open = async name => {
    await page.getByRole('button', { name }).click()
    await expect(page.locator('dialog [data-status=ready]')).toBeVisible({ timeout: 30_000 })
  }
  const close = async () => {
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog')).toHaveCount(0)
  }
  for (const name of ['Minion duo', 'Minion trio', 'Minion duo']) {
    await open(name)
    await close()
  }
  expect(await contexts()).toBe(room + 1)

  await open('Minion trio')
  // Restored too: the context works again by then, but what was drawn in it is gone.
  await canvas.evaluate(async canvas => {
    const lose = canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
    const lost = new Promise(resolve => canvas.addEventListener('webglcontextlost', resolve, { once: true }))
    const restored = new Promise(resolve => canvas.addEventListener('webglcontextrestored', resolve, { once: true }))
    lose.loseContext()
    await lost
    setTimeout(() => lose.restoreContext())
    await restored
  })
  await expect(page.locator('dialog .room-stage--still img')).toBeVisible()
  await close()
  await open('Minion trio')
  expect(await contexts()).toBe(room + 2)
})

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`the trio respects ${reducedMotion} and can be paused after turning`, async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || isMobile, 'Check the rendered WebGL frames once on Chromium')
    await page.emulateMedia({ reducedMotion })
    await gotoPage(page, '/#minions')
    const card = page.getByRole('dialog', { name: 'Minion trio' })
    const canvas = card.locator('.room-stage-canvas[data-status=ready]')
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

test('the Home link shows the whole room from its top', async ({ page, isMobile }) => {
  // Windows short enough to scroll.
  await page.setViewportSize(isMobile ? { width: 390, height: 664 } : { width: 800, height: 600 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await page.locator('.enter-room').click()
  await expect(page.locator('.clay-overview')).toHaveAttribute('data-inside', 'true')
  if (!isMobile) await page.locator('.enter-room').click() // the list isn't shown inside
  if (isMobile) await page.locator('.wall-label[data-wall=desk]').click()
  await page.locator(isMobile ? '.room-projects [data-project=paxos]' : '.room-directory [data-project=paxos]').click()
  await expect(page.locator('.room-project')).toBeVisible()
  await page.locator('#main').evaluate(main => main.scrollTo(0, 200))
  await page.locator('header a[href="/"]').first().click()
  await expect(page.locator('.clay-overview')).toHaveAttribute('data-focus', 'home')
  await expect(page.locator('.clay-overview')).not.toHaveAttribute('data-inside')
  await expect.poll(() => page.locator('#main').evaluate(main => main.scrollTop)).toBe(0)
})

test('the tour keeps what it talks about in view', async ({ page, isMobile }) => {
  await page.setViewportSize(isMobile ? { width: 320, height: 568 } : { width: 1280, height: 720 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, isMobile ? '/' : '/#view-screen')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Show me around' }).click()
  const tour = page.locator('.room-tour')
  await expect(tour).toContainText('Start with a project')
  // From a close-up it goes to the whole room first.
  await expect(page.locator('.wall-label[data-wall=desk]')).toBeInViewport({ ratio: .99 })
  // On a computer it's beside the room, not over it.
  if (!isMobile) {
    const [text, room] = [await tour.boundingBox(), await page.locator('.model-view').boundingBox()]
    expect(text.x + text.width).toBeLessThanOrEqual(room.x)
  }
  await tour.getByRole('button', { name: 'Next' }).click()
  if (isMobile) {
    await expect(page.locator('.model-view')).toBeInViewport({ ratio: .7 })
    // A third line scrolls the roof out of view.
    expect((await tour.locator('.room-tour-text').last().boundingBox()).height).toBeLessThan(45)
    // The room keeps to the middle.
    const { x, width } = await page.locator('.model-view').boundingBox()
    expect(Math.abs(x + width / 2 - 160)).toBeLessThan(1)
  }
  await tour.getByRole('button', { name: 'Next' }).click()
  await expect(tour).toContainText('Change the style')
  await expect(page.locator('.look-button')).toBeInViewport({ ratio: 1 })
  await tour.getByRole('button', { name: 'Next' }).click()
  await tour.getByRole('button', { name: 'Next' }).click()
  await expect(page.locator('.enter-room')).toBeInViewport({ ratio: 1 })
  await expect(tour).toBeInViewport({ ratio: .95 })
})

test('a short window on a computer keeps its own layout', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have theirs')
  await page.setViewportSize({ width: 1100, height: 480 })
  await gotoPage(page, '/')
  await expect(page.locator('h1')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.room-guide .room-resume')).toBeVisible()
  // Opening the tallest project once left its way back under the header.
  await page.setViewportSize({ width: 800, height: 600 })
  await page.locator('.room-directory [data-project=notchrouter]').click()
  await expect(page.locator('.room-project-back')).toBeVisible()
  await page.waitForTimeout(300)
  const header = await page.locator('header').first().boundingBox()
  expect((await page.locator('.clay-tabs').boundingBox()).y).toBeGreaterThanOrEqual(header.y + header.height - 1)
})

test('the shortest window with the column fits the projects and the tour, and tabbing brings the projects back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have theirs')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1000, height: 501 })
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  const rows = page.locator('.room-directory li a')
  await expect(rows.last()).toBeInViewport({ ratio: 1 })
  await page.locator('.room-areas [data-wall=shelf]').hover()
  await expect(page.locator('.area-note')).toBeVisible()
  await rows.first().focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(rows.first()).toBeFocused()
  await expect(page.locator('.area-note')).toBeHidden()
  await page.getByRole('button', { name: 'Show me around' }).click()
  const next = page.locator('.room-tour').getByRole('button', { name: 'Next' })
  await next.click()
  await expect(page.locator('.room-tour')).toContainText('Look around')
  await expect(next).toBeInViewport({ ratio: 1 })
})

test('all five labels fit on the map on small phones, each with its own tap area', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The desktop map is wider')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  // Include the short landscape layout, where the map shares a row with the list.
  for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 844], [750, 292]]) {
    await page.setViewportSize({ width, height })
    // ResizeObserver places the labels after the viewport changes.
    await expect.poll(() => page.locator('.wall-label:not([data-state=off])').evaluateAll(labels => {
      const boxes = labels.map(label => ({ wall: label.dataset.wall, box: label.getBoundingClientRect() })).filter(({ box }) => box.width)
      const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top + .5 || b.bottom <= a.top + .5
      return boxes.map(({ wall }) => wall).concat(boxes.flatMap((one, i) => boxes.slice(i + 1)
        .filter(other => !apart(one.box, other.box)).map(other => `${one.wall} overlaps ${other.wall}`)))
    }), { message: `Map at ${width} × ${height}` }).toEqual(['desk', 'screen', 'shelf', 'window', 'notebook'])
  }
})

test('on a phone, the Style panel shows all of itself, and the switch when it comes', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A computer’s opens upward')
  await page.setViewportSize({ width: 402, height: 690 })
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Style: Clay' }).click()
  const panel = page.locator('#look-panel')
  await expect(panel).toBeInViewport({ ratio: 1 })
  await panel.getByRole('radio', { name: 'Anime' }).check({ force: true })
  await expect(panel.locator('.look-moving')).toBeInViewport({ ratio: 1 })
  await expect(panel).toBeInViewport({ ratio: 1 })
})

test('inside the room on a phone, the labels stay clear of the buttons', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A computer’s buttons are below the picture')
  await page.setViewportSize({ width: 402, height: 714 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await page.locator('.enter-room').click()
  await expect(page.locator('.clay-overview')).toHaveAttribute('data-inside')
  await expect(page.locator('.wall-label[data-wall=notebook]')).toBeVisible()
  const covered = () => page.evaluate(() => {
    const boxes = selector => [...document.querySelectorAll(selector)].filter(el => el.checkVisibility({ visibilityProperty: true })).map(el => el.getBoundingClientRect())
    const buttons = boxes('.model-toolbar button')
    return boxes('.wall-label').filter(a => buttons.some(b => a.left < b.right && b.left < a.right && a.top < b.bottom - .5 && b.top < a.bottom - .5)).length
  })
  await expect.poll(covered).toBe(0)
  // A small turn doesn't lose the one that starts at the edge.
  const { x, y, width } = await page.locator('.model-view').boundingBox()
  await page.mouse.move(x + width / 2, y + 60)
  await page.mouse.down()
  await page.mouse.move(x + width / 2 + 18, y + 60, { steps: 4 })
  await page.mouse.up()
  await expect(page.locator('.wall-label[data-wall=notebook]')).toBeVisible()
  await expect.poll(covered).toBe(0)
})

test('on its side, the Moving scenery switch can be pressed', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A phone held sideways')
  await page.setViewportSize({ width: 750, height: 340 })
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Style: Clay' }).click()
  await page.getByRole('radio', { name: 'Anime' }).check({ force: true })
  const moving = page.getByRole('switch', { name: 'Moving scenery' })
  await expect(moving).toBeChecked()
  await moving.click()
  await expect(moving).not.toBeChecked()
})

test('on its side, the dock keeps to its half of the screen', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone-chromium', 'The same rules in every browser')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 667, height: 375 })
  await gotoPage(page, '/')
  await expect(page.locator('.mobile-room')).toBeVisible()
  const spills = () => page.locator('.room-directory').evaluate(directory => {
    const { left, right } = directory.getBoundingClientRect()
    const names = [...directory.querySelectorAll('li a')].map(link => link.getBoundingClientRect())
    return names.some((box, i) => box.left < left - 1 || box.right > right + 1 || i && box.left < names[i - 1].right - .5)
  })
  for (const tour of [false, true]) {
    if (tour) await page.getByRole('button', { name: 'Show me around' }).click()
    for (const [width, height] of [[568, 320], [620, 375], [667, 375], [844, 390]]) {
      await page.setViewportSize({ width, height })
      await expect.poll(spills, `${width} × ${height}${tour ? ' with the tour' : ''}`).toBe(false)
    }
  }
})

test('the door is named on the map, however long the visitor was elsewhere', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone-chromium', 'The same timer in every browser')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/#shelf')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(4500) // longer than the name stays
  await page.locator('.mobile-back').click()
  const name = page.locator('.enter-room b')
  await expect(name).toHaveAttribute('data-shown')
  await expect(name).not.toHaveAttribute('data-shown', { timeout: 10_000 })
})

test('the smallest maps still name all five labels', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phones only')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // An iPhone 17's window less its safe areas, where Pixel's room is the smallest, and the
  // smallest upright, where Anime's once lost Window.
  for (const [look, width, height] of [['pixel', 750, 292], ['anime', 320, 568]]) {
    await page.setViewportSize({ width, height })
    await gotoPage(page, `/?look=${look}`)
    await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('.wall-label[data-state=name]:visible'), look).toHaveCount(5)
  }
})

test('a finger on a label scrolls the page up and down, and turns the room sideways', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone-chromium', 'Real touches need Chromium’s devtools protocol')
  await page.setViewportSize({ width: 375, height: 390 }) // short enough to scroll
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.wall-label[data-state=name]')).toHaveCount(5, { timeout: 15_000 })
  await page.evaluate(() => {
    window.hid = 0
    new MutationObserver(() => { window.hid += document.querySelector('[data-turning]') ? 1 : 0 })
      .observe(document.querySelector('.model-view'), { attributes: true, attributeFilter: ['data-turning'] })
  })
  const session = await page.context().newCDPSession(page)
  const desk = page.locator('.wall-label[data-wall=desk]')
  const swipe = async (dx, dy, x) => {
    const box = await desk.boundingBox()
    const y = box.y + box.height / 2
    x ??= box.x + box.width / 2
    // Not the sticky bar, which a scrolled label slides under.
    expect(await desk.evaluate((label, at) => label.contains(document.elementFromPoint(...at)), [x, y])).toBe(true)
    const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    await send('touchStart', [{ x, y }])
    for (let i = 1; i <= 8; i++) await send('touchMove', [{ x: x + dx * i / 8, y: y + dy * i / 8 }])
    await send('touchEnd', [])
  }
  const scrolled = () => page.locator('#main').evaluate(main => main.scrollTop)
  await swipe(6, -120)
  await expect.poll(scrolled).toBeGreaterThan(20)
  expect(await page.evaluate(() => window.hid)).toBe(0)
  await expect(desk).toHaveCSS('opacity', '1')

  // Let the scroll glide to a stop, then bring the label back out from under the sticky bar.
  let last
  await expect.poll(async () => last === (last = await scrolled()), { intervals: [200] }).toBe(true)
  await page.locator('#main').evaluate(main => { main.scrollTop = 0 })
  // Reset has something to do only once the room has turned.
  const reset = page.getByRole('button', { name: 'Reset view' })
  await expect(reset).toBeHidden()
  await swipe(90, 6)
  await expect.poll(() => page.evaluate(() => window.hid)).toBe(1)
  await expect(page.locator('.model-view')).not.toHaveAttribute('data-turning')
  await expect(desk).toHaveCSS('opacity', '1')
  expect(await scrolled()).toBeLessThan(10)
  // It follows the door, and leaves the focus on the room as it goes.
  await page.locator('.enter-room').focus()
  await page.keyboard.press('Tab')
  await expect(reset).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(reset).toBeHidden()
  await expect(page.locator('.model-view canvas')).toBeFocused()
  // From the very edge of the screen, the swipe is Safari's.
  await desk.evaluate(label => { label.style.translate = `${-label.getBoundingClientRect().left}px 0` })
  await swipe(90, 6, 12)
  expect(await page.evaluate(() => window.hid)).toBe(1)
  await expect(page).toHaveURL(/:\d+\/$/)
})

test('inside the room, a drag past the end eases back to the TV', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone-chromium', 'The camera is the same everywhere')
  await gotoPage(page, '/')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await page.locator('.enter-room').click()
  const tv = page.locator('.wall-label[data-wall=screen]')
  // Where the TV is across the canvas, from 0 to 1, once the camera has stopped.
  const at = () => tv.evaluate(label => parseFloat(label.style.left) / label.offsetParent.clientWidth)
  let last
  const rest = async () => {
    await expect.poll(async () => last === (last = await at()), { intervals: [300], timeout: 20_000 }).toBe(true)
    return last
  }
  await rest()
  const box = await page.locator('.model-view canvas').boundingBox()
  // Above the controls in the corners.
  const y = box.y + box.height * .78
  const pull = async () => {
    await page.mouse.move(box.x + box.width - 40, y)
    await page.mouse.down()
    await page.mouse.move(box.x + 30, y, { steps: 4 })
    const held = await at()
    await page.mouse.up()
    return { held, let: await rest() }
  }
  const first = await pull()
  const again = await pull()
  expect(again.held).toBeLessThan(again.let - .05)
  expect(again.let).toBeCloseTo(first.let, 2)
  // The bare wall beside the TV never takes over the view.
  expect(again.let).toBeGreaterThan(.45)
})

// iOS Safari has already drawn the page it swipes back to, so the first frame after that has
// to match it: no flight back from the close-up, and nothing in its old place.
const ready = '.room-areas .wall-label[data-state=name]'
const marks = '.wall-label'
for (const [from, open] of [['the projects', 'desk'], ['the shelf', 'shelf']]) {
  test(`a swipe back from ${from} lands in one frame`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Only touch screens swipe back')
    test.slow() // Draws the 3D room twice
    await gotoPage(page, '/')
    await expect(page.locator(ready)).not.toHaveCount(0, { timeout: 40_000 })
    await page.locator(`.wall-label[data-wall=${open}]`).tap()
    await page.mouse.move(1, 1) // or WebKit's stand-in for a finger lights the row it's left on
    await expect(page.locator(ready)).toHaveCount(0)
    await page.evaluate(marks => {
      window.places = () => [...document.querySelectorAll(marks)].map(mark => {
        const { x, y } = mark.getBoundingClientRect()
        return `${mark.dataset.wall} ${Math.round(x)} ${Math.round(y)}`
      })
      // Just after the first paint, not before the page has had its turn.
      window.addEventListener('popstate', () => requestAnimationFrame(() => {
        const { port1, port2 } = new MessageChannel()
        port1.onmessage = () => { window.first = window.places() }
        port2.postMessage(null)
      }), { once: true })
    }, marks)
    await page.goBack()
    await expect(page.locator(ready)).not.toHaveCount(0)
    await page.waitForTimeout(1000) // longer than a flight
    expect(await page.evaluate(() => window.first)).toEqual(await page.evaluate(() => window.places()))
  })
}

test('the shelf pins and labels stay separate on small phones', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The desktop uses different pins')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/#shelf-keepsakes')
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

test('at rest the anime room redraws only its backdrop, and nothing where that is slow', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone-chromium', 'The same in every browser')
  // Counts the draw calls in each drawn frame, without drawing: CI has no GPU, so for real
  // even the backdrop is too slow there. `hold` is how long each frame then takes.
  await page.addInitScript(() => {
    window.drawn = []
    window.hold = 0
    // The rest of what a frame costs without a GPU: filling and copying whole pictures.
    for (const name of ['clear', 'blitFramebuffer', 'generateMipmap']) WebGL2RenderingContext.prototype[name] = () => {}
    let frame
    for (const name of ['drawArrays', 'drawElements']) {
      WebGL2RenderingContext.prototype[name] = () => {
        if (frame !== document.timeline.currentTime) {
          frame = document.timeline.currentTime
          window.drawn.push(0)
          for (const end = performance.now() + window.hold; performance.now() < end;);
        }
        window.drawn[window.drawn.length - 1] += 1
      }
    }
  })
  await gotoPage(page, '/?look=anime&sky=clear')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.wall-label[data-state=name]')).toHaveCount(5, { timeout: 30_000 })
  await expect.poll(() => page.evaluate(() => window.drawn.at(-1)), { message: 'Draw calls in the last frame' }).toBe(1)
  // Hold each frame up, as a machine without a GPU does.
  const drawnAtRest = () => page.evaluate(async () => {
    const before = window.drawn.length
    await new Promise(resolve => setTimeout(resolve, 1500))
    return window.drawn.length - before
  })
  await page.evaluate(() => { window.hold = 150 })
  await expect.poll(drawnAtRest, { message: 'Frames drawn in 1.5 s' }).toBe(0)
  // The switch keeps to the visitor's choice, and says why nothing moves.
  await page.getByRole('button', { name: 'Style: Anime' }).click()
  const panel = page.locator('#look-panel')
  const moving = page.getByRole('switch', { name: 'Moving scenery' })
  const note = panel.getByRole('status')
  await expect(moving).toBeChecked()
  await expect(note).toHaveText('Paused: too slow on this device')
  // Another style starts afresh, and is still too slow.
  await panel.getByRole('radio', { name: 'Pixel' }).check({ force: true })
  await expect(note).toBeEmpty()
  await expect(note).not.toBeEmpty({ timeout: 15_000 })
  // Off stays off, though the machine now keeps up and the room is drawn again.
  const places = () => panel.locator('label, input').evaluateAll(all => all.map(el => JSON.stringify(el.getBoundingClientRect())))
  const before = await places()
  await moving.click()
  await expect(moving).not.toBeChecked()
  await expect(note).toBeEmpty()
  expect(await places(), 'Where everything in the panel is').toEqual(before)
  await page.evaluate(() => { window.hold = 0 })
  const { width, height } = page.viewportSize()
  const drawn = await page.evaluate(() => window.drawn.length)
  await page.setViewportSize({ width: width - 20, height: height - 40 })
  await expect.poll(() => page.evaluate(() => window.drawn.length)).toBeGreaterThan(drawn)
  await expect.poll(drawnAtRest, { message: 'Frames drawn in 1.5 s, switched off' }).toBe(0)
  // On tries again. More than once if a busy test machine stalls the frame it tries.
  await expect(async () => {
    await moving.setChecked(false)
    await moving.setChecked(true)
    expect(await drawnAtRest(), 'Frames drawn in 1.5 s, switched on').toBeGreaterThan(2)
  }).toPass()
  await expect(note).toBeEmpty()
})
