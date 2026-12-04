// Seahawks game days, from the same undocumented Sleeper schedule the fantasy card uses
// (api.sleeper.app/schedule/nfl/…, CORS *, cached ~10 min by Sleeper). Each game has a
// date and a status (pre_game, in_game, complete) but no kickoff time or score. Home's
// status line says it's waiting for the next game while one is on the schedule, and
// "watching" only while a game is on; on the day of a game the cap on the shelf glows and
// its card says so. Shared by Home and /room through useSyncExternalStore stores, like
// lib/currentRead.js.
import { useSyncExternalStore } from 'react'

export const TEAM = 'SEA'
const SLEEPER_STATE = 'https://api.sleeper.app/v1/state/nfl'
const SLEEPER_SCHEDULE = 'https://api.sleeper.app/schedule/nfl'
const CACHE_KEY = 'game_day_v1'
// The schedule barely changes until a game is on, so it's kept 10 minutes; on game day,
// while the tab is visible, it's checked every 5 (statuses move pre_game → in_game → complete).
export const GAME_DAY_TTL_MS = 10 * 60 * 1000
export const GAME_DAY_POLL_MS = 5 * 60 * 1000
const TIMEOUT_MS = 6000

const NAMES = {
  ARI: 'Cardinals', ATL: 'Falcons', BAL: 'Ravens', BUF: 'Bills', CAR: 'Panthers', CHI: 'Bears',
  CIN: 'Bengals', CLE: 'Browns', DAL: 'Cowboys', DEN: 'Broncos', DET: 'Lions', GB: 'Packers',
  HOU: 'Texans', IND: 'Colts', JAX: 'Jaguars', KC: 'Chiefs', LAC: 'Chargers', LAR: 'Rams',
  LV: 'Raiders', MIA: 'Dolphins', MIN: 'Vikings', NE: 'Patriots', NO: 'Saints', NYG: 'Giants',
  NYJ: 'Jets', PHI: 'Eagles', PIT: 'Steelers', SEA: 'Seahawks', SF: '49ers', TB: 'Buccaneers',
  TEN: 'Titans', WAS: 'Commanders',
}
export const teamName = (abbr) => NAMES[abbr] ?? abbr

// YYYY-MM-DD in Seattle (en-CA formats dates that way).
export const seattleDate = (at) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)

// The team's game on `date`, as { team, opponent, home, status }, or null.
export function todaysGame(schedule, date, team = TEAM) {
  const game = (schedule ?? []).find((entry) => entry.date === date && (entry.home === team || entry.away === team))
  if (!game) return null
  const home = game.home === team
  return { team, opponent: home ? game.away : game.home, home, status: game.status }
}

// Whether the team has a game still to play, today or later (none between seasons).
export function hasNextGame(schedule, date, team = TEAM) {
  return (schedule ?? []).some(
    (entry) => entry.date >= date && entry.status !== 'complete' && (entry.home === team || entry.away === team),
  )
}

// Home's status line: "Watching" while today's game is on, "Waiting" while there's another
// game to come, else null (the off-season: Home shows status.json's status).
export function gameDayStatus(game, nextGame = false) {
  if (game?.status === 'in_game') return `Watching the ${teamName(game.team)} game 🏈`
  if (nextGame) return `Waiting for the next ${teamName(TEAM)} game 🏈`
  return null
}

let games = null
let snapshot = null
let upcoming = false
let started = false
let timer = null
let inFlight = null
const listeners = new Set()

function emit() {
  const date = seattleDate(Date.now())
  const next = todaysGame(games, date)
  const nextUpcoming = hasNextGame(games, date)
  const same = next?.status === snapshot?.status && next?.opponent === snapshot?.opponent && nextUpcoming === upcoming
  if (same) return
  snapshot = next
  upcoming = nextUpcoming
  for (const listener of listeners) listener()
}

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY))
    return cached && Array.isArray(cached.games) ? cached : null
  } catch {
    return null
  }
}

function writeCache(list) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), games: list }))
  } catch {
    // Storage full or blocked: it's fetched again next visit.
  }
}

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`Sleeper returned ${response.status}`)
  return response.json()
}

function refresh() {
  inFlight ??= (async () => {
    try {
      const state = await getJson(SLEEPER_STATE)
      const season = state.league_season ?? state.season
      const type = state.season_type === 'post' ? 'post' : 'regular'
      const schedule = await getJson(`${SLEEPER_SCHEDULE}/${type}/${season}`)
      if (!Array.isArray(schedule)) return
      // Only the team's games are kept (17 or so, not 272).
      games = schedule
        .filter((game) => game.home === TEAM || game.away === TEAM)
        .map(({ date, home, away, status }) => ({ date, home, away, status }))
      writeCache(games)
      emit()
    } catch {
      // Offline, blocked, or Sleeper changed the endpoint: no game-day touches.
    } finally {
      inFlight = null
    }
  })()
  return inFlight
}

// Every 5 minutes: re-read the date (a page left open past midnight), and refetch while
// today's game isn't over. "Waiting" only changes on a game day, so that's enough.
function tick() {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
  emit()
  if (snapshot && snapshot.status !== 'complete') refresh()
}

function subscribe(listener) {
  listeners.add(listener)
  if (!started) {
    started = true
    const cached = readCache()
    if (cached) {
      games = cached.games
      emit()
    }
    if (!cached || Date.now() - cached.savedAt >= GAME_DAY_TTL_MS) refresh()
  }
  timer ??= setInterval(tick, GAME_DAY_POLL_MS)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      clearInterval(timer)
      timer = null
    }
  }
}

// { team, opponent, home, status } on a game day, else null (always null in the prerender).
export default function useGameDay() {
  return useSyncExternalStore(subscribe, () => snapshot, () => null)
}

// true while the team has a game today or later that isn't over (false in the prerender).
export function useNextGame() {
  return useSyncExternalStore(subscribe, () => upcoming, () => false)
}

export function resetGameDay() {
  games = null
  snapshot = null
  upcoming = false
  started = false
  inFlight = null
  clearInterval(timer)
  timer = null
}
