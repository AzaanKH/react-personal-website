// The fantasy season in the Room: the weekly chart, and the drive on the TV. Sleeper is
// answered from here, with a made-up league whose season ends 12 yards from the end zone.
import AxeBuilder from '@axe-core/playwright'
import { SLEEPER_LEAGUE_NAME, SLEEPER_USER_ID } from '../../src/lib/sleeper.js'
import { expect, gotoPage, isChromium, test } from './support.js'

const MINE = 4
// Games won each week, of two: against the opponent and against the median.
const WINS = [2, 2, 2, 2, 0, 0, 2, 0, 2, 1, 1, 2, 2, 1]
const week = (won) => [
  { roster_id: MINE, matchup_id: 1, points: [90, 110, 150][won] },
  { roster_id: 1, matchup_id: 1, points: won === 1 ? 120 : 100 },
  { roster_id: 2, matchup_id: 2, points: 105 }, { roster_id: 3, matchup_id: 2, points: 80 },
]
const answers = {
  '/v1/state/nfl': { week: 16, display_week: 15, season_type: 'regular', season: '2026', league_season: '2026' },
  [`/v1/user/${SLEEPER_USER_ID}/leagues/nfl/2026`]: [{
    league_id: 'L', name: SLEEPER_LEAGUE_NAME, season: '2026', status: 'post_season', roster_positions: ['QB', 'BN'],
    settings: { league_average_match: 1, playoff_week_start: 15, playoff_round_type: 0, last_scored_leg: 15 },
  }],
  '/v1/league/L/rosters': [1, 2, 3, MINE].map((id) => ({
    roster_id: id, owner_id: id === MINE ? SLEEPER_USER_ID : `other-${id}`,
    settings: { wins: id === MINE ? 19 : 10, losses: id === MINE ? 9 : 18, ties: 0, fpts: 1700, fpts_decimal: 0 },
  })),
  '/v1/league/L/users': [{ user_id: SLEEPER_USER_ID, display_name: 'Me', metadata: { team_name: 'Test Team' } }],
  '/v1/league/L/winners_bracket': [
    { m: 1, r: 1, t1: 2, t2: 3, w: null, l: null }, { m: 2, r: 2, t1: MINE, t2: null, w: null, l: null },
    { m: 3, r: 2, t1: 1, t2: null, w: null, l: null }, { m: 4, r: 3, p: 1, t1: null, t2: null, w: null, l: null },
  ],
  '/v1/league/L/matchups/15': [{ roster_id: MINE, matchup_id: null, points: 0 }],
  '/schedule/nfl/regular/2026': [],
  ...Object.fromEntries(WINS.map((won, i) => [`/v1/league/L/matchups/${i + 1}`, week(won)])),
}

test.beforeEach(async ({ page }) => {
  test.slow()
  await page.route('https://api.sleeper.app/**', (route) => {
    const answer = answers[new URL(route.request().url()).pathname]
    return answer
      ? route.fulfill({ json: answer, headers: { 'access-control-allow-origin': '*' } })
      : route.fulfill({ status: 404, body: '' })
  })
})

const canvas = (page) => page.locator('.model-view canvas')

test('the season plays on the TV beside its weekly chart', async ({ page }) => {
  await gotoPage(page, '/room#view-screen')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible()
  const filter = page.getByRole('button', { name: 'Fantasy football', exact: true })
  await filter.click()
  // The Room focuses the filter on the next frame. On a slow machine that came after the
  // chart was focused below, and took the key press with it.
  await expect(filter).toBeFocused()

  await expect(page.getByText('Semifinal next')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Beat the league median in 11 of 14 weeks' })).toBeVisible()
  await expect(canvas(page)).toHaveAttribute('aria-label', /12 yards from the end zone/)

  const chart = page.getByRole('slider', { name: 'Weekly scores' })
  await chart.focus()
  await page.keyboard.press('End')
  await expect(chart).toHaveAttribute('aria-valuetext', /^Week 14: 110\.0 points/)

  // The columns can't push the page wider.
  expect(await page.locator('#main').evaluate((main) => main.scrollWidth - main.clientWidth)).toBeLessThanOrEqual(0)
  // On a phone the TV is above the list, so asking for it again brings it back.
  await page.getByRole('button', { name: 'Play it again' }).click()
  await expect(page.locator('.model-view')).toBeInViewport({ ratio: 0.7 })

  await page.getByRole('button', { name: 'Consoles', exact: true }).click()
  await expect(canvas(page)).not.toHaveAttribute('aria-label', /end zone/)
})

// The TV's own pixels, once nothing moves. Reduced motion shows how the drive ends at once.
test('the drive is drawn on the TV, and the game that was there comes back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/room#view-screen')
  await expect(page.locator('.model-view canvas.loaded')).toBeVisible()
  // The middle of the picture, clear of the labels over it.
  const tv = async () => {
    const box = await page.locator('.model-view').boundingBox()
    const clip = { x: box.x + box.width * 0.4, y: box.y + box.height * 0.3, width: box.width * 0.2, height: box.height * 0.15 }
    return (await page.screenshot({ clip })).toString('base64')
  }
  const game = await tv()
  await page.getByRole('button', { name: 'Fantasy football', exact: true }).click()
  await expect(canvas(page)).toHaveAttribute('aria-label', /12 yards from the end zone/)
  await page.locator('#main').evaluate((main) => { main.scrollTop = 0 })
  await expect.poll(tv).not.toBe(game)
  await page.getByRole('button', { name: 'Consoles', exact: true }).click()
  await page.locator('#main').evaluate((main) => { main.scrollTop = 0 })
  await expect.poll(tv).toBe(game)
})

test('the season arriving late moves nothing below it', async ({ page }) => {
  let release
  const held = new Promise((resolve) => { release = resolve })
  // The score comes first; the finished weeks and the playoffs are held back.
  await page.route(/matchups\/(\d|1[0-4])$|winners_bracket$/, async (route) => {
    await held
    await route.fallback()
  })
  await gotoPage(page, '/room#football')
  const below = page.locator('.room-project-pair')
  const place = () => below.evaluate((element) => element.offsetTop)
  await expect(page.getByLabel('Loading fantasy football').or(page.getByText('Test Team'))).toBeVisible()
  const loading = await place()
  await expect(page.getByText('Test Team')).toBeVisible()
  expect(Math.abs(await place() - loading)).toBeLessThanOrEqual(1)
  release()
  await expect(page.getByText('Semifinal next')).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Weekly scores' })).toBeVisible()
  expect(Math.abs(await place() - loading)).toBeLessThanOrEqual(1)
})

for (const theme of ['light', 'dark']) {
  test.describe(`${theme} theme`, () => {
    test.use({ theme, allowedProblems: [/connect-src.*fonts\.googleapis\.com|fonts\.googleapis\.com.*connect-src/] })

    test('the season has no serious accessibility violations', async ({ page }, testInfo) => {
      test.skip(!isChromium(testInfo), 'axe runs on Chromium')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await gotoPage(page, '/room#football')
      await expect(page.locator('.season-weeks')).toBeVisible()
      // Nothing to replay when nothing moves.
      await expect(page.getByRole('button', { name: 'Play it again' })).toHaveCount(0)
      await page.waitForTimeout(600)
      const { violations } = await new AxeBuilder({ page }).exclude('canvas').analyze()
      const serious = violations.filter(({ impact }) => ['serious', 'critical'].includes(impact))
      expect(serious.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`)).toEqual([])
    })
  })
}
