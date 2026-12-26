import { describe, expect, it, vi } from 'vitest'
import { fetchSleeperSummary, matchupResult, playerGameState, summarizeLeague, weekGameStatus } from '../../src/lib/sleeper'

const ME = 'me'
const roster = (rosterId, ownerId, wins, losses, fpts, fptsDecimal = 0) => ({
  roster_id: rosterId,
  owner_id: ownerId,
  settings: { wins, losses, ties: 0, fpts, fpts_decimal: fptsDecimal },
})

const fixture = {
  state: { season_type: 'regular', display_week: 4, week: 4, league_season: '2026' },
  league: {
    league_id: 'L1',
    name: 'Test League',
    season: '2026',
    settings: { league_average_match: 1 },
    roster_positions: ['QB', 'RB', 'FLEX', 'BN', 'BN'],
  },
  rosters: [
    roster(1, 'a', 5, 1, 503, 70),
    roster(2, ME, 5, 1, 478, 90),
    roster(3, 'b', 6, 0, 400),
    roster(4, 'c', 0, 6, 294, 50),
  ],
  users: [
    { user_id: ME, display_name: 'Me', metadata: { team_name: 'My Team' } },
    { user_id: 'a', display_name: 'Other', metadata: { team_name: 'Rude Name' } },
  ],
  matchups: [
    { roster_id: 2, matchup_id: 1, points: 125.92, starters: ['4943', '0', 'KC'], starters_points: [20.5, 0, 9] },
    { roster_id: 1, matchup_id: 1, points: 122, starters: ['111', '222', '333'], starters_points: [10, 12, 14] },
    { roster_id: 3, matchup_id: 2, points: 90 },
    { roster_id: 4, matchup_id: 2, points: 80 },
  ],
}

describe('summarizeLeague', () => {
  it('summarizes my record, rank, and this week’s matchup', () => {
    expect(summarizeLeague({ ...fixture, userId: ME })).toEqual({
      season: '2026',
      teamName: 'My Team',
      record: { wins: 5, losses: 1, ties: 0 },
      pointsFor: 478.9,
      // Behind 6-0, and behind the other 5-1 team on points for.
      rank: 3,
      totalTeams: 4,
      medianGames: true,
      matchup: {
        week: 4,
        myPoints: 125.92,
        opponentPoints: 122,
        // Bench slots are dropped; an empty slot ("0") has no player.
        myLineup: [
          { slot: 'QB', playerId: '4943', points: 20.5 },
          { slot: 'RB', playerId: null, points: 0 },
          { slot: 'FLEX', playerId: 'KC', points: 9 },
        ],
        opponentLineup: [
          { slot: 'QB', playerId: '111', points: 10 },
          { slot: 'RB', playerId: '222', points: 12 },
          { slot: 'FLEX', playerId: '333', points: 14 },
        ],
        gameStatus: null,
      },
    })
  })

  it('never includes another team’s name or anything that identifies the league', () => {
    const serialized = JSON.stringify(summarizeLeague({ ...fixture, userId: ME }))
    expect(serialized).not.toContain('Rude Name')
    expect(serialized).not.toContain('Test League')
    expect(serialized).not.toContain('L1')
  })

  it('has no matchup outside the season or on a bye', () => {
    const offseason = { ...fixture, state: { ...fixture.state, season_type: 'off' } }
    expect(summarizeLeague({ ...offseason, userId: ME }).matchup).toBeNull()

    const bye = { ...fixture, matchups: [{ roster_id: 2, matchup_id: null, points: 0 }] }
    expect(summarizeLeague({ ...bye, userId: ME }).matchup).toBeNull()
  })

  it('returns null when the user has no roster in the league', () => {
    expect(summarizeLeague({ ...fixture, userId: 'nobody' })).toBeNull()
  })
})

describe('fetchSleeperSummary', () => {
  it('finds this season’s league by name and fetches the current week', async () => {
    const responses = {
      '/state/nfl': fixture.state,
      [`/user/${ME}/leagues/nfl/2026`]: [{ league_id: 'X', name: 'Another' }, fixture.league],
      '/league/L1/rosters': fixture.rosters,
      '/league/L1/users': fixture.users,
      '/league/L1/matchups/4': fixture.matchups,
      '/league/L1/matchups/1': fixture.matchups,
      '/league/L1/matchups/2': fixture.matchups,
      '/league/L1/matchups/3': fixture.matchups,
      'https://api.sleeper.app/schedule/nfl/regular/2026': [
        { week: 4, home: 'CAR', away: 'DET', status: 'pre_game' },
        { week: 3, home: 'KC', away: 'LV', status: 'complete' },
      ],
    }
    const fetchMock = vi.fn(async (url) => Response.json(responses[url.replace('https://api.sleeper.app/v1', '')]))
    vi.stubGlobal('fetch', fetchMock)

    const summary = await fetchSleeperSummary({ userId: ME, leagueName: 'Test League' })

    expect(summary.season).toBe('2026')
    expect(summary.matchup.myPoints).toBe(125.92)
    expect(summary.matchup.gameStatus).toEqual({ CAR: 'pre_game', DET: 'pre_game' })
    // Three finished weeks on top of the six.
    expect(fetchMock).toHaveBeenCalledTimes(9)
    expect(summary.weeks[0]).toEqual({ week: 1, points: 125.92, median: 106, opponent: 122, beat: true, wins: 2, ties: 0, games: 2 })
    expect(summary.missing).toEqual([])
    expect(JSON.stringify(summary)).not.toMatch(/Rude Name|Test League|L1/)

    // The next check only asks for the latest of them again.
    fetchMock.mockClear()
    const next = await fetchSleeperSummary({ userId: ME, leagueName: 'Test League', known: summary })
    expect(next.weeks).toEqual(summary.weeks)
    expect(fetchMock.mock.calls.map(([url]) => url).filter((url) => /matchups\/[123]$/.test(url))).toHaveLength(1)
  })

  it('still summarizes when the (undocumented) schedule endpoint fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (url.includes('/schedule/')) return new Response('', { status: 500 })
      const path = url.replace('https://api.sleeper.app/v1', '')
      const responses = {
        '/state/nfl': fixture.state,
        [`/user/${ME}/leagues/nfl/2026`]: [fixture.league],
        '/league/L1/rosters': fixture.rosters,
        '/league/L1/users': fixture.users,
        '/league/L1/matchups/4': fixture.matchups,
      }
      return Response.json(responses[path])
    }))
    const summary = await fetchSleeperSummary({ userId: ME, leagueName: 'Test League' })
    expect(summary.matchup.myPoints).toBe(125.92)
    expect(summary.matchup.gameStatus).toBeNull()
  })

  it('does not let a stalled schedule hold back the scores', async () => {
    const responses = {
      '/state/nfl': fixture.state,
      [`/user/${ME}/leagues/nfl/2026`]: [fixture.league],
      '/league/L1/rosters': fixture.rosters,
      '/league/L1/users': fixture.users,
      '/league/L1/matchups/4': fixture.matchups,
    }
    vi.stubGlobal('fetch', vi.fn((url, { signal } = {}) => {
      if (!url.includes('/schedule/')) {
        return Promise.resolve(Response.json(responses[url.replace('https://api.sleeper.app/v1', '')]))
      }
      // Never answers; only gives up when its signal aborts.
      return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
    }))

    const summary = await fetchSleeperSummary({ userId: ME, leagueName: 'Test League', scheduleTimeoutMs: 30 })

    expect(summary.matchup.myPoints).toBe(125.92)
    expect(summary.matchup.gameStatus).toBeNull()
    // Nor do the finished weeks, which failed here.
    expect(summary).toMatchObject({ weeks: [], missing: [1, 2, 3] })
  })

  // What a visitor sees with a schedule that comes `after` this many ms: the first score's games,
  // the last one's, how long the first took, and how many there were before the whole.
  async function watch(after, known) {
    const responses = {
      '/state/nfl': fixture.state,
      [`/user/${ME}/leagues/nfl/2026`]: [fixture.league],
      '/league/L1/rosters': fixture.rosters,
      '/league/L1/users': fixture.users,
    }
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (url.includes('/schedule/')) {
        await new Promise((resolve) => { setTimeout(resolve, after) })
        return Response.json([{ week: 4, home: 'CAR', away: 'DET', status: 'complete' }])
      }
      return Response.json(responses[url.replace('https://api.sleeper.app/v1', '')] ?? fixture.matchups)
    }))
    const start = Date.now()
    const onScore = vi.fn(({ matchup }) => ({ took: Date.now() - start, games: matchup.gameStatus }))
    const whole = await fetchSleeperSummary({ userId: ME, leagueName: 'Test League', known, onScore })
    return { whole, scores: onScore.mock.calls.length, last: whole.matchup.gameStatus, ...onScore.mock.results[0].value }
  }
  const FINAL = { CAR: 'complete', DET: 'complete' }

  it('gives a first score with its games, but doesn’t wait long for them', async () => {
    const healthy = await watch(60)
    expect(healthy).toMatchObject({ games: FINAL, scores: 1 })
    // What moves during games isn't taken from the browser's cache, which would show an old score.
    const live = () => fetch.mock.calls.filter(([, options]) => options.cache === 'no-cache').map(([url]) => url.match(/rosters|users|schedule|matchups.*/)?.[0]).sort()
    // A first visit's schedule may be: the Room is already asking for it.
    expect(live()).toEqual(['matchups/4', 'rosters'])
    await watch(0, healthy.whole)
    expect(live()).toEqual(['matchups/4', 'rosters', 'schedule'])
    expect(await watch(1500)).toMatchObject({ games: null, last: FINAL, scores: 2, took: expect.toSatisfy((ms) => ms < 1000) })
  })

  it('never takes away the games on screen while newer ones are on their way', async () => {
    const { whole } = await watch(0)
    expect(await watch(600, whole)).toMatchObject({ games: FINAL, last: FINAL, scores: 1 })
  })

  // `answer(week)` is what Sleeper says about a finished week: undefined fails.
  function stubSeason(answer, league = fixture.league) {
    const responses = {
      '/state/nfl': fixture.state,
      [`/user/${ME}/leagues/nfl/2026`]: [league],
      [`/league/${league.league_id}/rosters`]: fixture.rosters,
      [`/league/${league.league_id}/users`]: fixture.users,
      [`/league/${league.league_id}/matchups/4`]: fixture.matchups,
    }
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      const path = url.replace('https://api.sleeper.app/v1', '')
      const week = Number(path.match(/matchups\/([123])$/)?.[1])
      const body = week ? await answer(week) : responses[path]
      return body ? Response.json(body) : new Response('', { status: 500 })
    }))
    return (options) => fetchSleeperSummary({ userId: ME, leagueName: 'Test League', scheduleTimeoutMs: 1000, ...options })
  }

  it('gives the score while the finished weeks are still on their way', async () => {
    let release
    const held = new Promise((resolve) => { release = resolve })
    const load = stubSeason(() => held.then(() => fixture.matchups))
    const onScore = vi.fn()
    const whole = load({ onScore })
    await vi.waitFor(() => expect(onScore).toHaveBeenCalledOnce())
    expect(onScore.mock.calls[0][0]).toMatchObject({ matchup: { myPoints: 125.92 }, weeks: null })
    release()
    expect((await whole).weeks).toHaveLength(3)
  })

  it('keeps the weeks that came when one fails, and what was known of the latest', async () => {
    const partial = await stubSeason((week) => week !== 2 && fixture.matchups)()
    expect(partial.weeks.map(({ week }) => week)).toEqual([1, 3])
    expect(partial.missing).toEqual([2])
    // The next check fills the gap, though the latest week now comes back empty.
    const next = await stubSeason((week) => week === 3 ? { nonsense: true } : fixture.matchups)({ known: partial })
    expect(next.weeks.map(({ week }) => week)).toEqual([1, 2, 3])
    expect(next.missing).toEqual([])
  })

  it('forgets the weeks of another league, or of other scoring', async () => {
    const known = await stubSeason(() => fixture.matchups)()
    for (const changed of [{ league_id: 'L2' }, { scoring_settings: { rec: 1 } }]) {
      const onScore = vi.fn()
      const next = await stubSeason(() => undefined, { ...fixture.league, ...changed })({ known, onScore })
      expect(onScore.mock.calls[0][0].weeks).toBeNull()
      expect(next.weeks).toEqual([])
    }
  })

  it('rejects when Sleeper fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))
    await expect(fetchSleeperSummary({ userId: ME })).rejects.toThrow('503')
  })
})

describe('game state', () => {
  const status = weekGameStatus(
    [
      { week: 4, home: 'CAR', away: 'DET', status: 'pre_game' },
      { week: 4, home: 'LV', away: 'KC', status: 'complete' },
      { week: 4, home: 'NO', away: 'ATL', status: 'in_game' },
      { week: 5, home: 'PHI', away: 'DAL', status: 'pre_game' },
    ],
    4,
  )

  it.each([
    ['DET', 'upcoming'],
    ['KC', 'final'],
    ['ATL', 'live'],
    ['PHI', 'bye'],
  ])('%s is %s', (team, expected) => {
    expect(playerGameState(status, team)).toBe(expected)
  })

  it('is unknown without a schedule or a team', () => {
    expect(playerGameState(null, 'DET')).toBeNull()
    expect(playerGameState(status, null)).toBeNull()
  })
})

describe('matchupResult', () => {
  const final = { KC: 'complete', LV: 'complete', DET: 'complete', CAR: 'complete' }
  const matchup = (myPoints, opponentPoints, gameStatus = final) => ({ myPoints, opponentPoints, gameStatus })

  it('is decided only once every game of the week is complete', () => {
    expect(matchupResult(matchup(130, 100))).toBe('won')
    expect(matchupResult(matchup(90, 100))).toBe('lost')
    expect(matchupResult(matchup(100, 100))).toBe('tied')
  })

  it('does not call a Thursday lead a win', () => {
    expect(matchupResult(matchup(130, 100, { ...final, DET: 'in_game' }))).toBeNull()
    expect(matchupResult(matchup(130, 100, { ...final, CAR: 'pre_game' }))).toBeNull()
  })

  it('is unknown without a schedule, an opponent, or a matchup', () => {
    expect(matchupResult(matchup(130, 100, null))).toBeNull()
    expect(matchupResult(matchup(130, 100, {}))).toBeNull()
    expect(matchupResult(matchup(130, null))).toBeNull()
    expect(matchupResult(null)).toBeNull()
  })
})
