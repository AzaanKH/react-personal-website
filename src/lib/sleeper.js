import { firstWeek, lastFinishedWeek, playoffStatus, summarizeWeek } from './fantasySeason.js'

// Sleeper's read-only API needs no key and allows browser requests
// (Access-Control-Allow-Origin: *), so the room calls it directly instead of
// going through a Netlify Function. https://docs.sleeper.com/
const SLEEPER_API = 'https://api.sleeper.app/v1'

// Sleeper user "AzaanKhalfe". The league is looked up by name each season because a
// keeper league gets a new league_id every year; if the name changes, the first NFL
// league for the season is used instead.
export const SLEEPER_USER_ID = '734368165714345984'
export const SLEEPER_LEAGUE_NAME = 'Ummati Official'

// How long one request may take. A slow link needs about 8 s for its first, with a round trip of
// 2 s, so this can't be much shorter. The caller allows more after a failure.
export const REQUEST_TIMEOUT_MS = 12000
// How long to leave Sleeper alone when it says it's asked too often. It doesn't let a browser
// read its Retry-After (Access-Control-Expose-Headers).
const RATE_LIMIT_WAIT_MS = 60000
// Until when that is. Kept here so that every request obeys it, also one the page can do without,
// and closing football and opening it again doesn't ask sooner.
let heldUntil = 0
export const sleeperHeldUntil = () => heldUntil
export function isSleeperHeld() {
  const left = heldUntil - Date.now()
  return left > 0 && left <= RATE_LIMIT_WAIT_MS // More, and the clock was set back.
}
export function resetSleeperHold() {
  heldUntil = 0
}

const withTimeout = (signal, timeoutMs) => {
  const timeout = AbortSignal.timeout(timeoutMs)
  return signal ? AbortSignal.any([signal, timeout]) : timeout
}

// `live` is for what moves during games. Sleeper's headers let a browser show its old copy while
// it fetches the new one, so each check would show the score of the check before. 'no-cache' asks
// first, and an unchanged answer comes back empty (304).
const getJson = async (path, signal, { live = false, base = SLEEPER_API } = {}) => {
  if (isSleeperHeld()) throw new Error('Sleeper asked to wait')
  const response = await fetch(`${base}${path}`, { signal, cache: live ? 'no-cache' : 'default' })
  if (response.ok) return response.json()
  if (response.status === 429) heldUntil = Date.now() + RATE_LIMIT_WAIT_MS
  throw new Error(`Sleeper request failed (${response.status})`)
}

// Undocumented (it's what Sleeper's own app uses), so it's optional: if it fails, the
// lineup shows plain points instead of "Yet to play". Sleeper caches it for 10 minutes.
const SLEEPER_SCHEDULE = 'https://api.sleeper.app/schedule/nfl'
// The schedule only adds "Yet to play" labels, so it gets a short timeout of its own: a
// stalled schedule must never hold back scores that have already arrived.
export const SCHEDULE_TIMEOUT_MS = 4000
// How long a first score waits for it, so a won week comes with its badge. It's 3 KB and usually
// lands with the rest.
const SCHEDULE_GRACE_MS = 300

// { DET: 'pre_game', KC: 'complete', ... } for one week. Teams without a game are on bye.
export function weekGameStatus(schedule, week) {
  const status = {}
  for (const game of schedule ?? []) {
    if (game.week !== week) continue
    status[game.home] = game.status
    status[game.away] = game.status
  }
  return status
}

// How a lineup row should read: 0 points before kickoff means "hasn't played", not "scored 0".
export function playerGameState(gameStatus, team) {
  if (!gameStatus || !team) return null
  const status = gameStatus[team]
  if (!status) return 'bye'
  if (status === 'complete') return 'final'
  if (status === 'in_game') return 'live'
  return 'upcoming'
}

// 'won' | 'lost' | 'tied' once every NFL game of the week is over, else null. Without the
// (optional) schedule a finished week can't be told apart from a Thursday lead, so that's
// null too. Head-to-head only: the weekly median game isn't counted.
export function matchupResult(matchup) {
  if (!matchup || matchup.opponentPoints == null) return null
  const statuses = Object.values(matchup.gameStatus ?? {})
  if (statuses.length === 0 || statuses.some((status) => status !== 'complete')) return null
  if (matchup.myPoints > matchup.opponentPoints) return 'won'
  if (matchup.myPoints < matchup.opponentPoints) return 'lost'
  return 'tied'
}

const pointsFor = (settings) => (settings?.fpts ?? 0) + (settings?.fpts_decimal ?? 0) / 100

// Sleeper's default standings order: wins, then points for.
const byStanding = (a, b) =>
  (b.settings?.wins ?? 0) - (a.settings?.wins ?? 0) || pointsFor(b.settings) - pointsFor(a.settings)

// Pairs each starting slot (QB, RB, FLEX, ...) with the player Sleeper started there.
// `starters` follows the order of the league's non-bench roster_positions; an empty
// slot is "0". Names are resolved later from /api/nfl-players, only when the lineup
// is opened.
export function buildLineup(league, entry) {
  const slots = (league.roster_positions ?? []).filter((slot) => slot !== 'BN' && slot !== 'IR' && slot !== 'TAXI')
  return slots.map((slot, index) => {
    const playerId = entry?.starters?.[index]
    return {
      slot,
      playerId: playerId && playerId !== '0' ? playerId : null,
      points: entry?.starters_points?.[index] ?? 0,
    }
  })
}

// Only this account's team is named. Opponents appear as a score, never a team name,
// and the league's name and ID are left out so it can't be looked up from the page.
export function summarizeLeague({ state, league, rosters, users, matchups, schedule, userId = SLEEPER_USER_ID }) {
  const mine = rosters.find((roster) => roster.owner_id === userId)
  if (!mine) return null

  const owner = users.find((user) => user.user_id === userId)
  const standings = [...rosters].sort(byStanding)
  const week = state.season_type === 'regular' || state.season_type === 'post' ? state.display_week : null

  let matchup = null
  const myMatchup = week ? matchups?.find((entry) => entry.roster_id === mine.roster_id) : null
  if (myMatchup?.matchup_id != null) {
    const opponent = matchups.find(
      (entry) => entry.matchup_id === myMatchup.matchup_id && entry.roster_id !== mine.roster_id,
    )
    matchup = {
      week,
      myPoints: myMatchup.points ?? 0,
      opponentPoints: opponent?.points ?? null,
      myLineup: buildLineup(league, myMatchup),
      opponentLineup: opponent ? buildLineup(league, opponent) : [],
      gameStatus: schedule ? weekGameStatus(schedule, week) : null,
    }
  }

  return {
    season: league.season,
    teamName: owner?.metadata?.team_name || owner?.display_name || 'My team',
    record: {
      wins: mine.settings?.wins ?? 0,
      losses: mine.settings?.losses ?? 0,
      ties: mine.settings?.ties ?? 0,
    },
    pointsFor: Math.round(pointsFor(mine.settings) * 100) / 100,
    rank: standings.indexOf(mine) + 1,
    totalTeams: rosters.length,
    // League setting that adds a win/loss each week for beating the league median, so
    // the record has two results per week.
    medianGames: Boolean(league.settings?.league_average_match),
    matchup,
  }
}

// Resolves to null on any failure, an answer that isn't a list of games, or after `timeoutMs`.
// Never rejects.
function fetchSchedule(seasonType, season, signal, timeoutMs, live) {
  return getJson(`/${seasonType}/${season}`, withTimeout(signal, timeoutMs), { live, base: SLEEPER_SCHEDULE })
    .then((games) => (Array.isArray(games) && games.every(Boolean) ? games : null)).catch(() => null)
}

// Tells whether saved weeks belong to this league and its scoring. A fingerprint, because the
// summary never holds the league's ID.
function fingerprint(league, rosterId) {
  const { league_id: id, scoring_settings: scoring, settings } = league
  let hash = 0
  for (const letter of JSON.stringify([id, rosterId, scoring, settings?.league_average_match])) {
    hash = (hash * 31 + letter.charCodeAt(0)) | 0
  }
  return hash
}

// The finished weeks and the playoffs, for the chart and the drive. What fails, or takes longer
// than `timeoutMs`, stays as it was `known`, week by week, and a week that was never known is
// listed in `missing`. Known weeks aren't asked for again, except the latest, whose stats can
// still be corrected.
async function fetchSeason({ state, league, rosterId, known, signal, timeoutMs }) {
  const limit = withTimeout(signal, timeoutMs)
  const first = firstWeek(league)
  const last = lastFinishedWeek(state, league)
  const medianGames = Boolean(league.settings?.league_average_match)
  const saved = new Map(known?.weeks?.map((entry) => [entry.week, entry]))
  const asked = Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i)
  const [weeks, playoffs] = await Promise.all([
    Promise.all(asked.map(async (week) => {
      if (week < last && saved.has(week)) return saved.get(week)
      // An answer that can't be read counts as none.
      const fresh = await getJson(`/league/${league.league_id}/matchups/${week}`, limit)
        .then((matchups) => summarizeWeek(week, matchups, rosterId, medianGames)).catch(() => null)
      return fresh ?? saved.get(week)
    })),
    ['post_season', 'complete'].includes(league.status)
      ? getJson(`/league/${league.league_id}/winners_bracket`, limit)
        .then((bracket) => playoffStatus(league, bracket, rosterId)).catch(() => null)
        .then((status) => status ?? known?.playoffs ?? null)
      : null,
  ])
  return { weeks: weeks.filter(Boolean), missing: asked.filter((_, i) => !weeks[i]), playoffs }
}

// `onScore` gets the summary as soon as the score is known, with the finished weeks still as
// they were in `known`, the last summary: null if they weren't. It's called again if the
// schedule comes later. Rejects once a request the score needs fails or takes longer than
// `timeoutMs`, and drops the others, so a retry never overlaps them.
export async function fetchSleeperSummary({
  signal,
  userId = SLEEPER_USER_ID,
  leagueName = SLEEPER_LEAGUE_NAME,
  timeoutMs = REQUEST_TIMEOUT_MS,
  scheduleTimeoutMs = SCHEDULE_TIMEOUT_MS,
  known,
  onScore,
} = {}) {
  const attempt = new AbortController()
  const either = signal ? AbortSignal.any([signal, attempt.signal]) : attempt.signal
  const get = (path, options) => getJson(path, withTimeout(either, timeoutMs), options)

  try {
    const state = await get('/state/nfl')
    const season = state.league_season ?? state.season
    const leagues = await get(`/user/${userId}/leagues/nfl/${season}`)
    const league = leagues.find((entry) => entry.name === leagueName) ?? leagues[0]
    if (!league) return null

    const week = state.display_week || state.week
    const seasonType = state.season_type === 'post' ? 'post' : 'regular'
    let schedule = null
    // The Room's game day asks for the same schedule just before. A first visit shares that request;
    // asking the server again would only start once it's answered, and double a slow one.
    const games = (week ? fetchSchedule(seasonType, season, either, scheduleTimeoutMs, Boolean(known)) : Promise.resolve(null))
      .then((answer) => { schedule = answer })
    const [rosters, users, matchups] = await Promise.all([
      get(`/league/${league.league_id}/rosters`, { live: true }),
      get(`/league/${league.league_id}/users`),
      week ? get(`/league/${league.league_id}/matchups/${week}`, { live: true }) : [],
    ])
    const rosterId = rosters.find((roster) => roster.owner_id === userId)?.roster_id
    if (rosterId == null) return null

    const source = fingerprint(league, rosterId)
    const saved = known?.season === league.season && known.source === source ? known : null
    const fetchedAt = Date.now()
    const summary = summarizeLeague({ state, league, rosters, users, matchups, userId })
    const score = () => ({
      ...summary, source, fetchedAt,
      matchup: summary.matchup && { ...summary.matchup, gameStatus: schedule && weekGameStatus(schedule, week) },
    })
    const giveScore = () => onScore?.({
      ...score(), weeks: saved?.weeks ?? null, missing: saved?.missing ?? [], playoffs: saved?.playoffs ?? null,
    })
    // Only now that nothing can fail any more, so that an attempt which does costs six requests and
    // not the whole season's.
    const finished = fetchSeason({ state, league, rosterId, known: saved, signal: either, timeoutMs: scheduleTimeoutMs })
    // With this week's games already on screen, a score without them would take a won week's badge
    // away until they came. The old score stays up instead.
    const { matchup } = saved ?? {}
    if (matchup?.week === week && matchup.gameStatus) await games
    else await Promise.race([games, new Promise((resolve) => { setTimeout(resolve, SCHEDULE_GRACE_MS) })])
    giveScore()
    if (!schedule) {
      await games
      if (schedule) giveScore()
    }
    const weeks = await finished
    return { ...score(), ...weeks }
  } finally {
    attempt.abort()
  }
}
