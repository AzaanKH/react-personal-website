// The fantasy season as it's told in the Room: each finished week against the league
// (components/interests/SeasonWeeks.jsx), the playoffs, and the whole season as one drive down
// a football field (studio/seasonDrive.js). Only this team's scores and its opponents' are
// kept, never a name.

const middle = (points) => {
  const sorted = [...points].sort((a, b) => a - b)
  const half = sorted.length / 2
  return (sorted[Math.floor(half)] + sorted[Math.ceil(half) - 1]) / 2
}
const cents = (value) => Math.round(value * 100) / 100
const has = (entry) => Number.isFinite(entry?.points)

// The first regular-season week the league plays, and the last that has been scored (0 if none).
export const firstWeek = (league) => league.settings?.start_week || 1
export function lastFinishedWeek(state, league) {
  if (state.season_type === 'pre') return 0
  const { playoff_week_start: playoffs, last_scored_leg: scored } = league.settings ?? {}
  // 0 is a league without playoffs, which plays on to the NFL's last week.
  const regular = playoffs === 0 ? 18 : (playoffs || 15) - 1
  const before = (state.week || state.display_week || 1) - 1
  // The NFL's own week only counts during the regular season: it starts again after it.
  const finished = state.season_type === 'regular' ? Math.min(scored ?? before, before) : scored ?? before
  return Math.max(0, Math.min(regular, finished))
}

// One finished week: this team's score, the league's median, the opponent's score, and how the
// week's games went (two of them where the league counts the median as one). Null if the answer
// is missing a score that would decide one, so a gap is never told as a win.
export function summarizeWeek(week, matchups, rosterId, medianGames) {
  const mine = matchups?.find((entry) => entry.roster_id === rosterId)
  if (!mine || !matchups.every(has) || !matchups.some((entry) => entry.points)) return null
  const { points } = mine
  const median = middle(matchups.map((entry) => entry.points))
  const bye = mine.matchup_id == null
  const opponent = bye ? null : matchups.find((entry) => entry.matchup_id === mine.matchup_id && entry !== mine)
  if (!bye && !opponent) return null
  const rivals = [...(bye ? [] : [opponent.points]), ...(medianGames ? [median] : [])]
  return {
    week, points, median: cents(median), opponent: opponent?.points ?? null,
    // Compared before the median is rounded.
    beat: points > median,
    wins: rivals.filter((theirs) => points > theirs).length,
    ties: rivals.filter((theirs) => points === theirs).length,
    games: rivals.length,
  }
}

const ROUNDS = ['Final', 'Semifinal', 'Quarterfinal']

// Where this team is in Sleeper's winners bracket: a list of games { m, r, w, l, t1, t2, p },
// where `p` is the place it's played for (1 is the title) and `t1_from: { w: 4 }` means
// "whoever wins game 4". Sleeper leaves that out for some rounds, so nothing here follows it.
// Null before there is a bracket, or if part of it is missing.
//   state: 'alive' | 'champion' | 'runner-up' | 'out' | 'missed'
//   round: the round it's in, or went out in. `toGo`: wins left to the title.
export function playoffStatus(league, bracket, rosterId) {
  const final = bracket?.find((game) => game.p === 1)
  if (!final) return null
  const last = final.r
  // Games for third place and below, and the ones losers play on the way there, don't count.
  const games = bracket.filter((game) => (!game.p || game.p === 1) && !game.t1_from?.l && !game.t2_from?.l)
  for (let round = 1; round <= last; round++) if (!games.some((game) => game.r === round)) return null
  const entries = games.filter((game) => game.t1 === rosterId || game.t2 === rosterId).sort((a, b) => a.r - b.r)
  if (!entries.length) return { state: 'missed' }
  // One loss ends it, whatever is played after.
  const lost = entries.findIndex((game) => game.l === rosterId)
  const mine = lost < 0 ? entries : entries.slice(0, lost + 1)
  // It plays every round from its first, and won all but the last of these.
  if (mine.some((game, i) => game.r !== mine[0].r + i || (i < mine.length - 1 && game.w !== rosterId))) return null
  const won = mine.filter((game) => game.w === rosterId).length
  const latest = mine.at(-1)
  const name = (round) => ROUNDS[last - round] ?? `Round ${round}`
  const entered = { won, rounds: last - mine[0].r + 1 }
  if (latest.l === rosterId) return { ...entered, state: latest.r === last ? 'runner-up' : 'out', round: name(latest.r) }
  if (latest.w === rosterId && latest.r === last) return { ...entered, state: 'champion', round: name(last) }
  // Won, but Sleeper hasn't filled in the next game yet.
  const round = latest.w === rosterId ? latest.r + 1 : latest.r
  const { playoff_week_start: start, playoff_round_type: type } = league.settings ?? {}
  return {
    ...entered, state: 'alive', round: name(round), toGo: last - round + 1,
    // Leagues can play a round over two weeks; then the week isn't said.
    week: start && !type ? start + round - 1 : null,
    bye: mine[0].r > 1 && won === 0,
  }
}

// How far a week moves the ball: every game won, every game lost, or anything between, ties
// included.
export const GAINS = { won: 10, split: 3, lost: -7 }
export const weekResult = ({ wins, ties, games }, medianGames) => (medianGames && games < 2
  ? 'split' // On a bye there's only the median, so neither both won nor both lost.
  : wins === games ? 'won' : wins || ties ? 'split' : 'lost')
const KICKOFF = 20
// The regular season can't score by itself: the end zone is the title.
const GOAL_LINE = 90

// The weeks that move the ball: a bye, in a league without median games, has nothing to win.
const decided = (weeks) => (weeks ?? []).filter((entry) => entry.games)
// Whether there is a drive to show: with a week missing, the ball would be in the wrong place.
export const canDrive = (summary) => decided(summary?.weeks).length > 0 && !summary.missing?.length

// The season as one drive. Each play is { week, points, result, from, to } in yards from the
// team's own goal line, or { round, result, from, to } for a playoff game.
export function planDrive({ weeks, playoffs, medianGames }) {
  let at = KICKOFF
  const plays = decided(weeks).map((entry) => {
    const result = weekResult(entry, medianGames)
    const from = at
    at = Math.min(GOAL_LINE, Math.max(1, at + GAINS[result]))
    return { week: entry.week, points: entry.points, result, from, to: at }
  })
  if (playoffs?.rounds) {
    const { won, rounds, state } = playoffs
    const start = at
    for (let i = 1; i <= won; i++) {
      const from = at
      at = start + (100 - start) * i / rounds
      plays.push({ round: ROUNDS[rounds - i] ?? 'Playoffs', result: 'won', from, to: at })
    }
    if (state === 'out' || state === 'runner-up') plays.push({ round: playoffs.round, result: 'stopped', from: at, to: at })
  }
  return { plays, at: Math.round(at) }
}

// "their 12-yard line", for the end of the drive.
export function yardLine(at) {
  if (at >= 100) return 'in the end zone'
  if (at === 50) return 'at midfield'
  return at > 50 ? `${100 - at} ${at === 99 ? 'yard' : 'yards'} from the end zone` : `on its own ${at}-yard line`
}
