import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SeasonWeeks from '../../src/components/interests/SeasonWeeks'
import { lastFinishedWeek, planDrive, playoffStatus, summarizeWeek, yardLine } from '../../src/lib/fantasySeason'
import { driveEnding, seasonDrive } from '../../src/studio/seasonDrive'

const league = { settings: { playoff_week_start: 15, playoff_round_type: 0, last_scored_leg: 15 } }
// Six teams, so 1 and 4 start in the second round. Game 5 is for fifth place, 7 for third.
const bracket = (changes = {}) => [
  { m: 1, r: 1, t1: 9, t2: 3 }, { m: 2, r: 1, t1: 10, t2: 2 },
  { m: 3, r: 2, t1: 1, t2: 9 }, { m: 4, r: 2, t1: 4, t2: 10 }, { m: 5, r: 2, p: 5, t1: 3, t2: 2 },
  { m: 6, r: 3, p: 1, t1: null, t2: null }, { m: 7, r: 3, p: 3, t1: null, t2: null },
].map(game => ({ w: null, l: null, ...game, ...changes[game.m] }))

const week = (number, wins, points = 100 + number) => ({ week: number, points, median: 105, opponent: 90, wins, games: 2 })
const season = (wins, playoffs = null) => ({
  weeks: wins.map((won, i) => week(i + 1, won)), playoffs, medianGames: true, record: { wins: 19, losses: 9, ties: 0 },
})
// This year's: eight weeks with both games won, three split and three with neither.
const REAL = [2, 2, 2, 2, 0, 0, 2, 0, 2, 1, 1, 2, 2, 1]
const semifinal = playoffStatus(league, bracket(), 4)

describe('the season so far', () => {
  it('counts the regular-season weeks that have been scored', () => {
    expect(lastFinishedWeek({ season_type: 'regular', display_week: 15 }, league)).toBe(14)
    expect(lastFinishedWeek({ season_type: 'regular', display_week: 4 }, { settings: { playoff_week_start: 15, last_scored_leg: 3 } })).toBe(3)
    expect(lastFinishedWeek({ season_type: 'regular', display_week: 1 }, { settings: {} })).toBe(0)
    expect(lastFinishedWeek({ season_type: 'pre', display_week: 3 }, league)).toBe(0)
  })

  it('scores a week against the opponent and the median', () => {
    const matchups = [
      { roster_id: 1, matchup_id: 1, points: 90 }, { roster_id: 2, matchup_id: 1, points: 120 },
      { roster_id: 3, matchup_id: 2, points: 70 }, { roster_id: 4, matchup_id: 2, points: 80 },
    ]
    expect(summarizeWeek(3, matchups, 1, true)).toEqual({ week: 3, points: 90, median: 85, opponent: 120, wins: 1, games: 2 })
    expect(summarizeWeek(3, matchups, 1, false)).toMatchObject({ wins: 0, games: 1 })
    expect(summarizeWeek(3, [], 1, true)).toBeNull()
  })

  it('follows the team through the bracket', () => {
    expect(playoffStatus(league, null, 4)).toBeNull()
    expect(playoffStatus(league, bracket(), 7)).toEqual({ state: 'missed' })
    expect(semifinal).toEqual({ state: 'alive', round: 'Semifinal', toGo: 2, week: 16, bye: true, won: 0, rounds: 2 })
    // Won it, before and after Sleeper fills in the final.
    const won = { 4: { w: 4, l: 10 } }
    for (const changes of [won, { ...won, 6: { t1: 1, t2: 4 } }]) {
      expect(playoffStatus(league, bracket(changes), 4)).toMatchObject({ state: 'alive', round: 'Final', toGo: 1, week: 17, won: 1 })
    }
    expect(playoffStatus(league, bracket({ ...won, 6: { t1: 1, t2: 4, w: 4, l: 1 } }), 4)).toMatchObject({ state: 'champion', won: 2 })
    expect(playoffStatus(league, bracket({ ...won, 6: { t1: 1, t2: 4, w: 1, l: 4 } }), 4)).toMatchObject({ state: 'runner-up', won: 1 })
    // The third-place game changes nothing.
    expect(playoffStatus(league, bracket({ 4: { w: 10, l: 4 }, 7: { t1: 9, t2: 4, w: 4, l: 9 } }), 4))
      .toMatchObject({ state: 'out', round: 'Semifinal', won: 0 })
  })

  it('turns the season into a drive that only a title finishes', () => {
    expect(planDrive(season(REAL, semifinal)).at).toBe(88)
    expect(yardLine(88)).toBe('12 yards from the end zone')
    expect(planDrive(season(Array(14).fill(2))).at).toBe(90)
    expect(planDrive(season(Array(14).fill(0))).at).toBe(1)
    const after = playoffs => planDrive(season(REAL, { rounds: 2, ...playoffs })).at
    expect(after({ state: 'alive', won: 1 })).toBe(94)
    expect(after({ state: 'champion', won: 2 })).toBe(100)
    expect(after({ state: 'out', won: 0, round: 'Semifinal' })).toBe(88)
  })
})

describe('the drive on the TV', () => {
  let drawn
  beforeEach(() => {
    drawn = []
    const ctx = new Proxy({ createLinearGradient: () => ({ addColorStop() {} }) }, {
      get: (target, key) => target[key] ?? ((...args) => { drawn.push([key, ...args]) }),
      set: (target, key, value) => {
        drawn.push([key, value])
        target[key] = value
        return true
      },
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
  })
  afterEach(() => vi.restoreAllMocks())
  const texture = () => ({ image: {}, dispose() {} })

  it.each([1, 5, 14, 17])('plays %i plays once, in under five seconds, and stops on the frame a link opens on', count => {
    const told = season(Array(count).fill(2), semifinal)
    const tv = seasonDrive(texture(), told)
    tv.start()
    tv.play()
    let frames = 0
    const looks = new Set()
    for (let going = true; going; frames++) {
      drawn.length = 0
      going = tv.step(1 / 60)
      looks.add(JSON.stringify(drawn))
      expect(frames).toBeLessThan(5 * 60)
    }
    const last = JSON.stringify(drawn)
    expect(looks.size).toBeGreaterThan(10)
    expect(tv.step(1)).toBe(false)
    drawn.length = 0
    seasonDrive(texture(), told).end()
    // Leaving out the gradient's colours, which this canvas can't compare.
    expect(JSON.stringify(drawn)).toBe(last)
  })

  it('says where the season stands', () => {
    const says = playoffs => driveEnding(season(REAL, playoffs))
    expect(says(null)).toEqual(['After week 14', 'Season under way'])
    expect(says(semifinal)).toEqual(['2 wins to go', 'Semifinal, week 16'])
    expect(says({ ...semifinal, round: 'Final', toGo: 1, week: null })).toEqual(['1 win to go', 'Final'])
    expect(says({ state: 'champion' })[0]).toBe('Touchdown')
    expect(says({ state: 'out', round: 'Semifinal' })[1]).toBe('Out in the Semifinal')
  })
})

describe('the weekly chart', () => {
  it('starts on the best week, and the arrow keys read out the others', async () => {
    const user = userEvent.setup()
    const onReplay = vi.fn()
    const weeks = [week(1, 2, 150.24), week(2, 0, 90), week(3, 1, 104)]
    render(<SeasonWeeks summary={{ ...season([]), weeks }} onReplay={onReplay} />)
    expect(screen.getByRole('heading', { name: 'Beat the league median in 1 of 3 weeks' })).toBeInTheDocument()
    const chart = screen.getByRole('slider', { name: 'Weekly scores' })
    expect(chart).toHaveAttribute('aria-valuetext', 'Week 1: 150.2 points, league median 105.0. Won both games.')
    expect(screen.getByText('Week 1 · Best')).toBeInTheDocument()
    chart.focus()
    await user.keyboard('{ArrowRight}')
    expect(chart).toHaveAttribute('aria-valuetext', 'Week 2: 90.0 points, league median 105.0. Lost both games.')
    await user.keyboard('{End}{ArrowRight}')
    expect(chart).toHaveAttribute('aria-valuenow', '3')
    expect(screen.getByText('Won one, lost one')).toBeInTheDocument()

    vi.spyOn(chart, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 300 })
    fireEvent.pointerDown(chart, { clientX: 150 })
    expect(chart).toHaveAttribute('aria-valuenow', '2')

    await user.click(screen.getByRole('button', { name: 'Play it again' }))
    expect(onReplay).toHaveBeenCalledOnce()
  })
})
