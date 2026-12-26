// Player names for the fantasy lineups, from the /api/nfl-players function (a trimmed,
// day-cached copy of Sleeper's player list). Names, positions, and teams only change
// with trades and signings, so the list is kept in localStorage for a day: a returning
// visitor opens lineups with no request at all. Points never come from here; they
// arrive with the (small) matchup response, which is the only thing that changes live.
const CACHE_KEY = 'nfl_players_v1'
export const PLAYERS_TTL_MS = 24 * 60 * 60 * 1000

// Only the in-flight request is shared (so opening both lineups at once fetches once).
// It's cleared when it settles: after that, freshness is decided by the localStorage TTL.
let request = null

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY))
    if (cached && Date.now() - cached.savedAt < PLAYERS_TTL_MS) return cached.players
  } catch {
    // Corrupt or unavailable storage: fall through to the network.
  }
  return null
}

function writeCache(players) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), players }))
  } catch {
    // ~110 KB; if storage is full the list just isn't kept between visits.
  }
}

export function loadNflPlayers() {
  const cached = readCache()
  if (cached) return Promise.resolve(cached)

  request ??= fetch('/api/nfl-players')
    .then((response) => {
      if (!response.ok) throw new Error(`Player names unavailable (${response.status})`)
      return response.json()
    })
    .then((body) => {
      const players = body.players ?? {}
      writeCache(players)
      return players
    })
    .finally(() => {
      request = null
    })
  return request
}

// The list asked for before anyone opened a lineup: { at, players }, a promise. Once per page load.
let early = null
// How old it may get before a click stops counting on it. Longer than an answer the CDN has to
// ask Sleeper for usually takes.
const EARLY_LIMIT_MS = 3000

// 'no-store' because the browser's cache holds back a request while the same one is running: if
// this one hung, the click's own would wait behind it. The list is kept in localStorage anyway.
async function fetchEarly() {
  const response = await fetch('/api/nfl-players', { cache: 'no-store' })
  if (!response.ok) throw new Error(`Player names unavailable (${response.status})`)
  const { players = {} } = await response.json()
  writeCache(players)
  return players
}

// Asks for the list ahead of the click on "Show lineups", when the browser is idle. It's 37 KB that
// many visitors never use, so not where data is scarce. Returns a function that calls it off.
export function prefetchNflPlayers() {
  const start = () => {
    const { saveData, effectiveType } = navigator.connection ?? {}
    if (saveData || /2g/.test(effectiveType) || navigator.onLine === false) return
    if (early || request || document.visibilityState === 'hidden' || readCache()) return
    early = { at: Date.now(), players: fetchEarly() }
    early.players.catch(() => {}) // the click asks again
  }
  // Safari has no requestIdleCallback.
  if (typeof window.requestIdleCallback !== 'function') {
    const timer = setTimeout(start, 200)
    return () => clearTimeout(timer)
  }
  const idle = window.requestIdleCallback(start)
  return () => window.cancelIdleCallback(idle)
}

// For the click: the early list, even half way or where it couldn't be saved. If that failed or
// hangs, a new request decides, as if there had been no early one.
export async function openNflPlayers() {
  if (!early || Date.now() - early.at >= PLAYERS_TTL_MS) return loadNflPlayers()
  const { at, players } = early
  const late = new Promise((resolve) => { setTimeout(resolve, at + EARLY_LIMIT_MS - Date.now()) })
  const list = await Promise.race([players.catch(() => null), late])
  if (list) return list
  const fresh = loadNflPlayers()
  return Promise.race([fresh, players.catch(() => fresh)])
}

export function resetNflPlayersCache() {
  request = null
  early = null
}
