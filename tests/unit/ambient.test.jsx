import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { sunLabel, sunPhase } from '../../src/lib/sun'
import useGameDay, { gameDayStatus, hasNextGame, seattleDate, TEAM, todaysGame } from '../../src/lib/gameDay'
import { BOOKS, objectById, OBJECTS, withGameDay } from '../../src/data/room'
import { handler as weatherHandler } from '../../netlify/functions/weather'
import StatusCorner from '../../src/components/StatusCorner'

const MIN = 60_000
// 2026-12-02 in Seattle: sunrise 7:41 AM, sunset 4:19 PM (PST, UTC-8), then tomorrow's.
const rise = Date.UTC(2026, 11, 2, 15, 41)
const set = Date.UTC(2026, 11, 3, 0, 19)
const weather = { sunrise: [rise, rise + 24 * 60 * MIN], sunset: [set, set + 24 * 60 * MIN] }

describe('sun', () => {
  it('knows whether the sun is up and what comes next', () => {
    expect(sunPhase(weather, rise - MIN)).toEqual({ up: false, next: 'sunrise', at: rise })
    expect(sunPhase(weather, rise + MIN)).toEqual({ up: true, next: 'sunset', at: set })
    expect(sunPhase(weather, set + MIN)).toMatchObject({ up: false, next: 'sunrise', at: rise + 24 * 60 * MIN })
  })

  it('has nothing to say without times, or once they have all passed', () => {
    expect(sunPhase({}, rise)).toBeNull()
    expect(sunPhase(undefined, rise)).toBeNull()
    expect(sunPhase(weather, set + 48 * 60 * MIN)).toBeNull()
  })

  it('counts down near a sunset, and gives Seattle’s clock time otherwise', () => {
    expect(sunLabel(sunPhase(weather, set - 42 * MIN), set - 42 * MIN)).toBe('Sunset in 42 min')
    expect(sunLabel(sunPhase(weather, rise + MIN), rise + MIN)).toBe('Sunset at 4:19 PM')
    expect(sunLabel(sunPhase(weather, set + MIN), set + MIN)).toBe('Sunrise at 7:41 AM')
    expect(sunLabel(null, rise)).toBeNull()
  })

  it('comes from the weather function as epoch ms', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      expect(String(url)).toContain('daily=sunrise,sunset')
      expect(String(url)).toContain('timeformat=unixtime')
      return Response.json({
        current: { temperature_2m: 44.6, weather_code: 0 },
        daily: { sunrise: [rise / 1000, null], sunset: [set / 1000] },
      })
    }))
    const response = await weatherHandler({ httpMethod: 'GET' })
    expect(JSON.parse(response.body)).toMatchObject({ temp: 45, sunrise: [rise], sunset: [set] })
  })
})

describe('game day', () => {
  const schedule = [
    { date: '2026-11-29', home: 'SF', away: 'SEA', status: 'complete', week: 12 },
    { date: '2026-12-07', home: 'SEA', away: 'DAL', status: 'in_game', week: 13 },
    { date: '2026-12-07', home: 'KC', away: 'DEN', status: 'pre_game', week: 13 },
    { date: '2026-12-19', home: 'PHI', away: 'SEA', status: 'pre_game', week: 15 },
  ]

  it('finds the Seahawks’ game on a Seattle date, home or away', () => {
    expect(todaysGame(schedule, '2026-12-07')).toEqual({ team: 'SEA', opponent: 'DAL', home: true, status: 'in_game' })
    expect(todaysGame(schedule, '2026-12-19')).toMatchObject({ opponent: 'PHI', home: false })
    expect(todaysGame(schedule, '2026-12-08')).toBeNull()
    expect(seattleDate(Date.UTC(2026, 11, 8, 6, 30))).toBe('2026-12-07') // 10:30 PM in Seattle
  })

  it('words Home’s status: watching while a game is on, waiting while one is to come', () => {
    expect(gameDayStatus({ team: 'SEA', opponent: 'DAL', home: true, status: 'in_game' }, true)).toBe('Watching the Seahawks game 🏈')
    expect(gameDayStatus({ team: 'SEA', opponent: 'PHI', home: false, status: 'pre_game' }, true)).toBe('Waiting for the next Seahawks game 🏈')
    expect(gameDayStatus({ team: 'SEA', opponent: 'DAL', home: true, status: 'complete' }, true)).toBe('Waiting for the next Seahawks game 🏈')
    expect(gameDayStatus(null, true)).toBe('Waiting for the next Seahawks game 🏈')
    // The off-season: no game to come, so Home falls back to status.json.
    expect(gameDayStatus({ team: 'SEA', opponent: 'DAL', home: true, status: 'complete' }, false)).toBeNull()
    expect(gameDayStatus(null)).toBeNull()
  })

  it('knows whether a game is still to come', () => {
    expect(hasNextGame(schedule, '2026-12-01')).toBe(true)
    expect(hasNextGame(schedule, '2026-12-07')).toBe(true) // today's, on now
    expect(hasNextGame(schedule, '2026-12-20')).toBe(false) // after the last one
    expect(hasNextGame([{ date: '2026-12-20', home: 'KC', away: 'DEN', status: 'pre_game' }], '2026-12-01')).toBe(false)
  })

  it('gives the cap a game-day kicker and leaves everything else alone', () => {
    const cap = objectById('cap')
    expect(cap.team).toBe(TEAM)
    const on = withGameDay(cap, { team: 'SEA', opponent: 'DAL', home: true, status: 'in_game' })
    expect(on.kicker).toBe('Game on')
    expect(on.facts.at(-1)).toEqual({ k: 'Today', v: 'vs the Cowboys, on now' })
    expect(withGameDay(cap, { team: 'SEA', opponent: 'PHI', home: false, status: 'pre_game' }).kicker).toBe('Game day')
    expect(withGameDay(cap, { team: 'SEA', opponent: 'PHI', home: false, status: 'complete' })).toBe(cap)
    expect(withGameDay(objectById('helmet'), { team: 'SEA', opponent: 'DAL', home: true, status: 'in_game' })).toBe(objectById('helmet'))
  })

  it('fetches the schedule once, keeps only the team’s games, and switches Home’s status', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.UTC(2026, 11, 7, 22)) // 2 PM in Seattle on the 7th
    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith('/state/nfl')) return Response.json({ league_season: '2026', season_type: 'regular' })
      if (url.endsWith('/schedule/nfl/regular/2026')) return Response.json(schedule)
      return new Response('', { status: 503 })
    })
    vi.stubGlobal('fetch', fetchMock)
    try {
      render(<StatusCorner onNavigate={() => {}} animate={false} />)
      expect(await screen.findByText('Watching the Seahawks game 🏈')).toBeInTheDocument()
      const cached = JSON.parse(localStorage.getItem('game_day_v1'))
      expect(cached.games).toHaveLength(3)
      expect(cached.games.every((game) => game.home === 'SEA' || game.away === 'SEA')).toBe(true)
      expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('sleeper'))).toHaveLength(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the usual status when Sleeper fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))
    function Probe() {
      const game = useGameDay()
      return <p>{game ? 'game' : 'no game'}</p>
    }
    render(<Probe />)
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(screen.getByText('no game')).toBeInTheDocument()
  })
})

describe('book lines', () => {
  it('carries each book’s line onto its card', () => {
    for (const book of BOOKS) {
      expect(OBJECTS.find((object) => object.id === book.id).line).toBe(book.line)
    }
    expect(objectById('ddia').line).toMatch(/UW/)
  })
})
