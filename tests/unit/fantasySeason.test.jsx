import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SeasonWeeks from '../../src/components/interests/SeasonWeeks'
import { canDrive, lastFinishedWeek, planDrive, playoffStatus, summarizeWeek, yardLine } from '../../src/lib/fantasySeason'
import { createPace } from '../../src/studio/pace'
import { driveEnding, seasonDrive } from '../../src/studio/seasonDrive'
import { useDriveOnTv } from '../../src/studio/useSeasonDrive'

const league = { settings: { playoff_week_start: 15, playoff_round_type: 0, last_scored_leg: 15 } }
// Six teams, so 1 and 4 start in the second round. Game 5 is for fifth place, 7 for third.
const bracket = (changes = {}) => [
  { m: 1, r: 1, t1: 9, t2: 3 }, { m: 2, r: 1, t1: 10, t2: 2 },
  { m: 3, r: 2, t1: 1, t2: 9 }, { m: 4, r: 2, t1: 4, t2: 10 }, { m: 5, r: 2, p: 5, t1: 3, t2: 2 },
  { m: 6, r: 3, p: 1, t1: null, t2: null }, { m: 7, r: 3, p: 3, t1: null, t2: null },
].map(game => ({ w: null, l: null, ...game, ...changes[game.m] }))

const week = (number, wins, points = 100 + number) => ({ week: number, points, median: 105, opponent: 90, beat: points > 105, wins, ties: 0, games: 2 })
const season = (wins, playoffs = null) => ({
  weeks: wins.map((won, i) => week(i + 1, won)), playoffs, missing: [], medianGames: true, record: { wins: 19, losses: 9, ties: 0 },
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
    // A week still being played isn't finished, whatever the league says.
    expect(lastFinishedWeek({ season_type: 'regular', week: 9, display_week: 9 }, { settings: { last_scored_leg: 9 } })).toBe(8)
    // Without playoffs, the season goes on past week 14.
    expect(lastFinishedWeek({ season_type: 'regular', week: 17 }, { settings: { playoff_week_start: 0, last_scored_leg: 16 } })).toBe(16)
    expect(lastFinishedWeek({ season_type: 'off', week: 1 }, { settings: { playoff_week_start: 15, last_scored_leg: 17 } })).toBe(14)
  })

  it('scores a week against the opponent and the median', () => {
    const matchups = [
      { roster_id: 1, matchup_id: 1, points: 90 }, { roster_id: 2, matchup_id: 1, points: 120 },
      { roster_id: 3, matchup_id: 2, points: 70 }, { roster_id: 4, matchup_id: 2, points: 80 },
    ]
    expect(summarizeWeek(3, matchups, 1, true)).toEqual({ week: 3, points: 90, median: 85, opponent: 120, beat: true, wins: 1, ties: 0, games: 2 })
    expect(summarizeWeek(3, matchups, 1, false)).toMatchObject({ wins: 0, games: 1 })
    expect(summarizeWeek(3, [], 1, true)).toBeNull()
  })

  it('never makes up a result', () => {
    const played = (mine, theirs, others = [70, 80]) => [
      { roster_id: 1, matchup_id: 1, points: mine }, { roster_id: 2, matchup_id: 1, points: theirs },
      { roster_id: 3, matchup_id: 2, points: others[0] }, { roster_id: 4, matchup_id: 2, points: others[1] },
    ]
    // A score that hasn't come isn't a zero, but a real zero is a loss.
    expect(summarizeWeek(1, played(90, null), 1, true)).toBeNull()
    expect(summarizeWeek(1, played(90, 100, [70, undefined]), 1, true)).toBeNull()
    expect(summarizeWeek(1, played(90, 100).slice(0, 1), 1, true)).toBeNull()
    expect(summarizeWeek(1, played(0, 0, [0, 0]), 1, true)).toBeNull()
    expect(summarizeWeek(1, played(0, 100), 1, true)).toMatchObject({ points: 0, wins: 0, games: 2 })
    // Ties are neither. Here the median is 100 too.
    expect(summarizeWeek(1, played(100, 100, [100, 80]), 1, true)).toMatchObject({ wins: 0, ties: 2, games: 2 })
    // The median rounds to this score, which is still above it.
    expect(summarizeWeek(1, played(100.01, 90, [100, 120]), 1, true)).toMatchObject({ median: 100.01, beat: true, wins: 2 })
    // A bye has only the median to beat, where that's a game.
    const bye = [{ roster_id: 1, matchup_id: null, points: 90 }, ...played(0, 80).slice(1)]
    expect(summarizeWeek(1, bye, 1, true)).toMatchObject({ opponent: null, wins: 1, games: 1 })
    const off = summarizeWeek(1, bye, 1, false)
    expect(off).toMatchObject({ wins: 0, games: 0 })
    expect(planDrive({ weeks: [off] })).toEqual({ plays: [], at: 20 })
    expect(planDrive({ weeks: [summarizeWeek(1, bye, 1, true)], medianGames: true }).at).toBe(23)
  })

  it('has no drive with a week missing or nothing played', () => {
    expect(canDrive(season(REAL))).toBe(true)
    expect(canDrive({ ...season(REAL), missing: [3] })).toBe(false)
    expect(canDrive({ ...season([]), weeks: null })).toBe(false)
    expect(canDrive(null)).toBe(false)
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

  it('makes no champion out of part of a bracket, or a game among losers', () => {
    const firstRound = [{ m: 1, r: 1, t1: 4, t2: 3, w: 4, l: 3 }]
    expect(playoffStatus(league, firstRound, 4)).toBeNull()
    expect(playoffStatus(league, bracket().filter(game => game.r !== 2), 4)).toBeNull()
    // Out in the first round, then a win on the way to fifth place, with no place on the game.
    const consoled = bracket({ 1: { w: 9, l: 3 }, 5: { p: undefined, w: 3, l: 2 } })
    expect(playoffStatus(league, consoled, 3)).toMatchObject({ state: 'out', round: 'Quarterfinal', won: 0 })
    // A semifinal left out can't be taken as won.
    const gap = bracket({ 1: { t1: 4, w: 4, l: 3 }, 6: { t1: 4, t2: 1, w: 4, l: 1 }, 4: { t1: 10, t2: 2 } })
    expect(playoffStatus(league, gap, 4)).toBeNull()
    const linked = bracket({ 5: { p: undefined, t1: 7, t2: 8, t1_from: { l: 1 }, t2_from: { l: 2 }, w: 7, l: 8 } })
    expect(playoffStatus(league, linked, 7)).toEqual({ state: 'missed' })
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

  it('still ends in five seconds on a machine that draws slowly', () => {
    for (const gaps of [[300], [1300], [16, 16, 16, 1000], [250, 16, 360], [50], [120, 40]]) {
      const tv = seasonDrive(texture(), season(Array(17).fill(2), semifinal))
      const pace = createPace(100)
      tv.start()
      tv.play()
      let now = 1000
      for (let i = 0, going = true; going; i++) {
        going = tv.step(pace.next(now) / 1000, now)
        if (going) now += gaps[i % gaps.length]
      }
      expect(now - 1000).toBeLessThan(5000)
    }
  })

  it('says where the season stands', () => {
    const says = playoffs => driveEnding(season(REAL, playoffs))
    expect(says(null)).toEqual(['After week 14', 'Season under way'])
    expect(says(semifinal)).toEqual(['2 wins to go', 'Semifinal · week 16'])
    expect(says({ ...semifinal, round: 'Final', toGo: 1, week: null })).toEqual(['1 win to go', 'Final'])
    expect(says({ state: 'champion' })[0]).toBe('Touchdown')
    expect(says({ state: 'out', round: 'Semifinal' })[1]).toBe('Out in the Semifinal')
  })
})

describe('when the TV plays it', () => {
  const told = season(REAL, semifinal)
  // What the scene is asked for: 'plays', 'ends' (as it ends) or 'off' (the TV's game again).
  function watch(first) {
    const asked = []
    const engine = { current: { season: (shown, play) => { asked.push(shown ? play ? 'plays' : 'ends' : 'off') } } }
    const { rerender, unmount } = renderHook(props => useDriveOnTv(engine, props), {
      initialProps: { ready: true, showing: false, play: false, drive: { run: 0 }, ...first },
    })
    return { asked, unmount, now: props => {
      asked.length = 0
      rerender({ ready: true, showing: true, play: true, drive: { season: told, run: 0 }, ...props })
      return asked
    } }
  }
  const later = { ...told, weeks: [...told.weeks, week(15, 0)] }

  it('plays for a click, however late the season arrives, and once', () => {
    const { now } = watch()
    expect(now({ drive: { run: 0 } })).toEqual([])
    expect(now()).toEqual(['plays'])
    // The same answer again, then another: that one is shown as it ends.
    expect(now({ drive: { season: { ...told }, run: 0 } })).toEqual([])
    expect(now({ drive: { season: later, run: 0 } })).toEqual(['off', 'ends'])
    expect(now({ drive: { season: later, run: 1 } })).toEqual(['plays'])
    // Leaving puts the game back, and coming back by a click plays it again.
    expect(now({ showing: false, drive: { run: 1 } })).toEqual(['off'])
    expect(now({ drive: { season: later, run: 1 } })).toEqual(['plays'])
    // No season to show any more, such as before the next one.
    expect(now({ drive: { season: null, run: 1 } })).toEqual(['off'])
  })

  it('forgets a click that nothing came of, and keeps one on Play it again', () => {
    const { now } = watch()
    expect(now({ drive: { season: null, run: 0 } })).toEqual([])
    expect(now()).toEqual(['ends'])
    const direct = watch({ showing: true })
    expect(direct.now({ play: false, drive: { run: 1 } })).toEqual([])
    expect(direct.now({ play: false, drive: { season: told, run: 1 } })).toEqual(['plays'])
  })

  it('shows how it ends for a link or Back, and tidies up when the page goes', () => {
    const direct = watch({ showing: true, drive: { season: told, run: 0 } })
    expect(direct.asked).toEqual(['ends'])
    direct.asked.length = 0
    direct.unmount()
    expect(direct.asked).toEqual(['off'])
    expect(watch().now({ play: false })).toEqual(['ends'])
  })
})

describe('the weekly chart', () => {
  it('names ties, and says which weeks are missing', () => {
    const weeks = [{ ...week(1, 1), ties: 1 }, { ...week(2, 0), ties: 2 }, { ...week(3, 0), games: 0 }]
    const { rerender } = render(<SeasonWeeks summary={{ ...season([]), weeks }} />)
    const chart = screen.getByRole('slider')
    for (const [key, said] of [['Home', 'Won one, tied one.'], ['ArrowRight', 'Tied both games.'], ['End', 'No game.']]) {
      fireEvent.keyDown(chart, { key })
      expect(chart.getAttribute('aria-valuetext')).toContain(said)
    }
    rerender(<SeasonWeeks summary={{ ...season([]), weeks, missing: [4, 6] }} onReplay={() => {}} />)
    expect(screen.getByText('Weeks 4 and 6 couldn’t be loaded.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Play it again' })).toBeNull()
  })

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
    // A mouse resting on the chart doesn't undo that when it leaves.
    fireEvent.pointerLeave(chart, { pointerType: 'mouse' })
    expect(chart).toHaveAttribute('aria-valuenow', '3')

    vi.spyOn(chart, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 300 })
    fireEvent.click(chart, { clientX: 150 })
    expect(chart).toHaveAttribute('aria-valuenow', '2')
    // A finger that sets off up the page picks nothing, and one that slides along picks as it goes.
    fireEvent.pointerDown(chart, { clientX: 20, clientY: 90, pointerType: 'touch' })
    fireEvent.pointerMove(chart, { clientX: 22, clientY: 80, pointerType: 'touch' })
    expect(chart).toHaveAttribute('aria-valuenow', '2')
    fireEvent.pointerMove(chart, { clientX: 250, clientY: 85, pointerType: 'touch' })
    expect(chart).toHaveAttribute('aria-valuenow', '3')

    await user.click(screen.getByRole('button', { name: 'Play it again' }))
    expect(onReplay).toHaveBeenCalledOnce()
  })
})
