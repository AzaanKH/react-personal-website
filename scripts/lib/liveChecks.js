// Is everything the live site depends on answering? The site hides a dead service behind a
// fallback (the saved book, the plain window, no game day), so nobody would notice otherwise.
// Only reads: nothing here sends a message or counts a visit. Needs no secrets.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { gamePoster, tmdbPoster } from '../../src/lib/posters.js'
import { fetchSleeperSummary } from '../../src/lib/sleeper.js'
import { SITE_URL } from '../../src/lib/routes.js'

export const BASE_URL = (process.env.TEST_BASE_URL || SITE_URL).replace(/\/+$/, '')
const TIMEOUT_MS = 15_000
const signal = () => AbortSignal.timeout(TIMEOUT_MS)

const need = (condition, message) => {
  if (!condition) throw new Error(message)
}

async function getJson(url, expected = 200) {
  const response = await fetch(`${BASE_URL}${url}`, { signal: signal() })
  const type = response.headers.get('content-type') || 'no content-type'
  need(type.includes('application/json'), `${url} answered ${response.status} ${type}, not JSON`)
  const body = await response.json()
  need(response.status === expected, `${url} answered ${response.status}, not ${expected}${body.error ? `: ${body.error}` : ''}`)
  return body
}

// Asks again after a dropped connection: one among 89 requests isn't a missing image.
async function imageWorks(url, tries = 3) {
  if (!url) return false
  try {
    return (await fetch(url, { method: 'HEAD', signal: signal() })).ok
  } catch (error) {
    if (tries === 1) throw error
    return imageWorks(url, tries - 1)
  }
}

async function missingPosters() {
  const shelves = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../../src/data/interests.json'), 'utf8'))
  const items = [
    ...['movies', 'shows', 'anime'].flatMap((shelf) => shelves[shelf].map((item) => ({ title: item.title, src: tmdbPoster(item.poster) }))),
    ...shelves.games.map((game) => ({ title: game.title, ...gamePoster(game) })),
  ]
  const missing = []
  const queue = [...items]
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      if (!(await imageWorks(item.src)) && !(await imageWorks(item.fallbackSrc))) missing.push(item.title)
    }
  }))
  return { total: items.length, missing }
}

const profile = async (query = '') => (await getJson(`/api/steam?endpoint=profile${query}`)).response?.players?.[0]

// Each `run` returns a detail to print, or throws.
export const LIVE_CHECKS = [
  {
    name: 'Pages, redirects and the security policy',
    why: 'These come from netlify.toml, and only the deployed site proves they work.',
    fix: 'Compare netlify.toml with the last deploy.',
    run: async () => {
      const home = await fetch(`${BASE_URL}/`, { signal: signal() })
      need(home.ok, `/ answered ${home.status}`)
      need(home.headers.has('content-security-policy'), 'no Content-Security-Policy header')
      const old = await fetch(`${BASE_URL}/gaming`, { redirect: 'manual', signal: signal() })
      need(old.headers.get('location')?.endsWith('/room#gaming'), `/gaming goes to ${old.headers.get('location')}`)
      // netlify dev answers unknown pages with Vite's index.html.
      if (new URL(BASE_URL).hostname === 'localhost') return
      const unknown = await fetch(`${BASE_URL}/no-such-page`, { signal: signal() })
      need(unknown.status === 404, `an unknown page answered ${unknown.status}`)
    },
  },
  {
    name: 'Steam',
    why: 'Recent games and hours disappear from the TV when the key or the profile stops working.',
    fix: 'Check STEAM_API_KEY and STEAM_ID in Netlify, and that the Steam profile is public.',
    run: async () => {
      await getJson('/api/steam', 400)
      const own = await profile()
      need(own?.steamid && own.personaname, 'the profile has no name or ID (is it private?)')
      const other = await profile('&steamid=76561197960435530')
      need(other?.steamid === own.steamid, 'the proxy returned another account for a supplied steamid')
      const recent = (await getJson('/api/steam?endpoint=recent')).response
      need(recent && (!recent.games || Array.isArray(recent.games)), 'recent games have an unexpected shape')
      return `${recent.games?.length ?? 0} recent games`
    },
  },
  {
    name: 'Hardcover (current book)',
    why: 'Its token expires. The site then shows the book saved in src/data/status.json and says nothing.',
    fix: 'Make a new token at hardcover.app/account/api, set HARDCOVER_TOKEN in Netlify, redeploy.',
    run: async () => {
      const { reading } = await getJson('/api/reading')
      return reading ? `reading, ${reading.progress ?? 'no'}% logged` : 'nothing marked as being read'
    },
  },
  {
    name: 'Sleeper (fantasy season)',
    why: 'The browser calls it directly, by league name. A renamed league or a changed answer empties the season.',
    fix: 'Check SLEEPER_LEAGUE_NAME and the parsing in src/lib/sleeper.js.',
    run: async () => {
      const summary = await fetchSleeperSummary({ signal: signal(), scheduleTimeoutMs: TIMEOUT_MS })
      need(summary, 'no league or no team found for this season')
      need(!summary.missing.length, `weeks ${summary.missing.join(', ')} could not be read`)
      need(!summary.matchup || summary.matchup.gameStatus, 'the undocumented schedule is gone, so nothing says "Yet to play"')
      const player = summary.matchup?.myLineup.find(({ playerId }) => /^\d+$/.test(playerId ?? ''))
      if (player) need(await imageWorks(`https://sleepercdn.com/content/nfl/players/thumb/${player.playerId}.jpg`), 'the undocumented player photos are gone')
      return `${summary.season} season, ${summary.weeks.length} finished weeks`
    },
  },
  {
    name: 'NFL player names',
    why: 'Lineups show bare IDs without them.',
    fix: 'See the function log for nfl-players in Netlify.',
    run: async () => {
      const count = Object.keys((await getJson('/api/nfl-players')).players ?? {}).length
      need(count > 1000, `only ${count} players`)
      return `${count} players`
    },
  },
  {
    name: 'Weather',
    why: 'The Room falls back to its own calendar and clock, with a clear sky.',
    fix: 'See the function log for weather in Netlify, and status.open-meteo.com.',
    run: async () => {
      const response = await fetch(`${BASE_URL}/.netlify/functions/weather`, { signal: signal() })
      need(response.ok, `answered ${response.status}`)
      need(JSON.stringify(await response.json()).includes('sunrise'), 'the answer has no sunrise')
    },
  },
  {
    name: 'Finisher count',
    why: 'The secrets card hides the count when Netlify Blobs fails.',
    fix: 'See the function log for finishers in Netlify.',
    run: async () => {
      const { count } = await getJson('/api/finishers')
      need(Number.isInteger(count), 'the count is not a number')
      return `${count} so far`
    },
  },
  {
    name: 'Contact form answers',
    why: 'This proves the function runs and rejects an empty message. It cannot prove that email arrives.',
    fix: 'See the function log for contact in Netlify.',
    run: async () => {
      const response = await fetch(`${BASE_URL}/api/contact`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
        signal: signal(),
      })
      need(response.status === 400, `an empty message answered ${response.status}, not 400`)
      return 'delivery itself is a manual check'
    },
  },
  {
    name: 'Shelf posters',
    why: 'They load from TMDB, IGDB and Steam. A replaced image leaves a text tile on the shelf.',
    fix: 'Update that entry in src/data/interests.json (or remove it and `npm run add` it again).',
    run: async () => {
      const { total, missing } = await missingPosters()
      need(!missing.length, `${missing.length} of ${total} are gone: ${missing.join(', ')}`)
      return `${total} images`
    },
  },
]
