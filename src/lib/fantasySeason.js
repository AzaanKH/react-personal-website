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
// 1 for a win, half for a tie.
const against = (mine, theirs) => (mine > theirs ? 1 : mine === theirs ? 0.5 : 0)

// The last regular-season week that has been scored, or 0.
export function lastFinishedWeek(state, league) {
  if (state.season_type === 'pre') return 0
  const { playoff_week_start: playoffs, last_scored_leg: scored } = league.settings ?? {}
  return Math.max(0, Math.min((playoffs || 15) - 1, scored ?? (state.display_week ?? 1) - 1))
}

// One finished week: this team's score, the league's median, the opponent's score, and how
// many of the week's games it won (two where the league counts the median as one).
export function summarizeWeek(week, matchups, rosterId, medianGames) {
  const mine = matchups?.find((entry) => entry.roster_id === rosterId)
  if (!mine?.points) return null
  const points = mine.points
  const median = middle(matchups.map((entry) => entry.points ?? 0))
  const opponent = mine.matchup_id == null
    ? undefined
    : matchups.find((entry) => entry.matchup_id === mine.matchup_id && entry !== mine)
  const results = [
    ...(opponent ? [against(points, opponent.points ?? 0)] : []),
    ...(medianGames ? [against(points, median)] : []),
  ]
  return {
    week, points, median: cents(median), opponent: opponent?.points ?? null,
    wins: results.reduce((sum, result) => sum + result, 0), games: results.length,
  }
}

const ROUNDS = ['Final', 'Semifinal', 'Quarterfinal']

// Where this team is in Sleeper's winners bracket: a list of games { m, r, w, l, t1, t2, p },
// where `p` is the place it's played for (1 is the title) and `t1_from: { w: 4 }` means
// "whoever wins game 4". Null before there is a bracket.
//   state: 'alive' | 'champion' | 'runner-up' | 'out' | 'missed'
//   round: the round it's in, or went out in. `toGo`: wins left to the title.
export function playoffStatus(league, bracket, rosterId) {
  if (!bracket?.length) return null
  // Games for third place and below don't count.
  const games = bracket.filter((game) => !game.p || game.p === 1)
  const last = Math.max(...games.map((game) => game.r))
  const mine = games.filter((game) => game.t1 === rosterId || game.t2 === rosterId).sort((a, b) => a.r - b.r)
  if (!mine.length) return { state: 'missed' }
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

// How far a week moves the ball: every game won, some of them, or none.
export const GAINS = { won: 10, split: 3, lost: -7 }
export const weekResult = ({ wins, games }) => (wins === games ? 'won' : wins ? 'split' : 'lost')
const KICKOFF = 20
// The regular season can't score by itself: the end zone is the title.
const GOAL_LINE = 90

// The season as one drive. Each play is { week, points, result, from, to } in yards from the
// team's own goal line, or { round, result, from, to } for a playoff game.
export function planDrive({ weeks, playoffs }) {
  let at = KICKOFF
  const plays = weeks.map((entry) => {
    const result = weekResult(entry)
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
