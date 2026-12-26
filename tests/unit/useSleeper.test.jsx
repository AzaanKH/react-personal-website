import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { prefetchSleeper, resetSleeper, useSleeper } from '../../src/hooks/useSleeper'
import { SLEEPER_LEAGUE_NAME, SLEEPER_USER_ID } from '../../src/lib/sleeper'

const KEY = 'sleeper_summary_v5'
const save = (age) => localStorage.setItem(KEY, JSON.stringify({ season: '2026', weeks: [], fetchedAt: Date.now() - age }))

afterEach(resetSleeper)

describe('useSleeper', () => {
  it('has settled at once with a fresh saved summary, and once Sleeper has failed with an old one', async () => {
    const fetchMock = vi.fn(async () => new Response('', { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)
    save(0)
    expect(renderHook(() => useSleeper()).result.current).toMatchObject({ settled: true, loading: false })
    expect(fetchMock).not.toHaveBeenCalled()

    save(60 * 60 * 1000)
    const { result } = renderHook(() => useSleeper())
    expect(result.current).toMatchObject({ settled: false, loading: false })
    await waitFor(() => expect(result.current.settled).toBe(true))
    expect(result.current.summary.season).toBe('2026')
    expect(result.current.error).toMatch('503')
  })

  it('forgets the saved season once there is no league', async () => {
    save(60 * 60 * 1000)
    vi.stubGlobal('fetch', vi.fn(async (url) => Response.json(url.includes('/state/') ? { season: '2027', season_type: 'pre' } : [])))
    const { result } = renderHook(() => useSleeper())
    await waitFor(() => expect(result.current).toMatchObject({ settled: true, summary: null }))
    expect(localStorage.getItem(KEY)).toBeNull()
  })
})

describe('useSleeper when Sleeper or the connection fails', () => {
  const SECOND = 1000
  const MINUTE = 60 * SECOND
  const week = (points) => [
    { roster_id: 1, matchup_id: 1, points }, { roster_id: 2, matchup_id: 1, points: 90 },
  ]
  const answers = {
    state: { week: 4, display_week: 4, season_type: 'regular', season: '2026' },
    leagues: [{ league_id: 'L', name: SLEEPER_LEAGUE_NAME, season: '2026', settings: {} }],
    rosters: [{ roster_id: 1, owner_id: SLEEPER_USER_ID, settings: { wins: 3 } }, { roster_id: 2, owner_id: 'b' }],
    users: [{ user_id: SLEEPER_USER_ID, display_name: 'Me' }],
    schedule: [],
    'matchups 1': week(80), 'matchups 2': week(80), 'matchups 3': week(80), 'matchups 4': week(100),
  }
  // What to do instead of answering: a status, 'hang', or undefined.
  let fault
  let asked
  let running
  let visibility

  beforeEach(() => {
    vi.useFakeTimers()
    // The real one isn't driven by fake timers.
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController()
      setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), ms)
      return controller.signal
    })
    visibility = 'visible'
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
    fault = () => undefined
    asked = []
    running = new Set()
    vi.stubGlobal('fetch', vi.fn((url, { signal }) => {
      const name = url.match(/matchups\/\d+$/)?.[0].replace('/', ' ') ?? url.match(/state|leagues|rosters|users|schedule/g).at(-1)
      const does = fault(name)
      asked.push(name)
      const request = { name }
      running.add(request)
      return new Promise((resolve, reject) => {
        const end = (settle, value) => { running.delete(request); settle(value) }
        signal.addEventListener('abort', () => end(reject, signal.reason))
        if (does === 'hang') return
        setTimeout(() => end(resolve, does ? new Response('', { status: does }) : Response.json(answers[name])), 50)
      })
    }))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const pass = (ms) => act(() => vi.advanceTimersByTimeAsync(ms))
  const turn = (to) => act(async () => {
    visibility = to
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const online = () => act(async () => { window.dispatchEvent(new Event('online')) })
  const count = (name) => asked.filter((entry) => entry === name).length

  it.each(['state', 'rosters', 'matchups 4'])('gets over one hung request (%s) in seconds', async (name) => {
    let hung = false
    fault = (entry) => {
      if (entry !== name || hung) return undefined
      hung = true
      return 'hang'
    }
    const { result } = renderHook(() => useSleeper())
    await pass(16 * SECOND)
    expect(result.current).toMatchObject({ loading: false, error: null, summary: { matchup: { myPoints: 100 } } })
    expect(result.current.summary.weeks).toHaveLength(3)
    expect(running.size).toBe(0)
  })

  it('drops the rest of an attempt that failed, and asks for no weeks', async () => {
    fault = (name) => name === 'users' ? 500 : name === 'rosters' || name === 'schedule' ? 'hang' : undefined
    renderHook(() => useSleeper())
    await pass(SECOND)
    expect(asked).toHaveLength(6)
    expect(running.size).toBe(0)
  })

  it('asks less and less often through an outage, then picks up again', async () => {
    fault = () => 503
    const { result } = renderHook(() => useSleeper())
    await pass(5 * SECOND)
    expect(asked).toHaveLength(2)
    await pass(10 * MINUTE)
    expect(asked.length).toBeLessThanOrEqual(16)
    expect(result.current).toMatchObject({ loading: false, error: expect.stringContaining('503') })
    fault = () => undefined
    await pass(MINUTE + SECOND)
    expect(result.current).toMatchObject({ error: null, summary: { matchup: { myPoints: 100 } } })
  })

  it('allows a slow link more time after each failure', async () => {
    fault = () => 'hang'
    renderHook(() => useSleeper())
    await pass(13 * SECOND)
    expect(running.size).toBe(0)
    // The second try has started, and is still going where the first had been given up.
    await pass(16 * SECOND)
    expect(asked).toHaveLength(2)
    expect(running.size).toBe(1)
  })

  it('tries again as soon as the connection is back, and only for what failed', async () => {
    fault = () => 503
    const { result } = renderHook(() => useSleeper())
    await pass(5 * MINUTE)
    fault = () => undefined
    await online()
    await pass(SECOND)
    expect(result.current).toMatchObject({ error: null, summary: { matchup: { myPoints: 100 } } })
    asked.length = 0
    await online()
    await pass(SECOND)
    expect(asked).toEqual([])
  })

  it('fetches nothing while the tab is hidden, and catches up when it shows', async () => {
    fault = () => 503
    const { result } = renderHook(() => useSleeper())
    await pass(SECOND)
    await turn('hidden')
    asked.length = 0
    await pass(10 * MINUTE)
    await online()
    await pass(MINUTE)
    expect(asked).toEqual([])
    fault = () => undefined
    await turn('visible')
    await pass(SECOND)
    expect(result.current.summary.matchup.myPoints).toBe(100)
  })

  it('leaves Sleeper alone for a minute on a 429, whatever the visitor does', async () => {
    fault = () => 429
    const first = renderHook(() => useSleeper())
    await pass(SECOND)
    expect(asked).toHaveLength(1)
    await online()
    await turn('hidden')
    await turn('visible')
    first.unmount()
    // Opened again: it says so at once, rather than looking like it's loading.
    const { result } = renderHook(() => useSleeper())
    expect(result.current).toMatchObject({ loading: false, settled: true, error: expect.any(String) })
    await pass(55 * SECOND)
    expect(asked).toHaveLength(1)
    fault = () => undefined
    await pass(6 * SECOND)
    expect(result.current).toMatchObject({ error: null, summary: { matchup: { myPoints: 100 } } })
  })

  it.each([['still on its way', 60], ['already in', SECOND]])('takes over a score fetched ahead that is %s', async (_, wait) => {
    prefetchSleeper()
    await pass(wait)
    const early = asked.length
    const { result } = renderHook(() => useSleeper())
    await pass(SECOND)
    expect(result.current).toMatchObject({ settled: true, summary: { matchup: { myPoints: 100 } } })
    // Six for the score, the first of them ahead, and three finished weeks. Each once.
    expect(early).toBeGreaterThan(0)
    expect(asked).toHaveLength(9)
    expect(new Set(asked).size).toBe(9)
    // The next check is a new one.
    await pass(3 * MINUTE)
    expect(count('matchups 4')).toBe(2)
  })

  it('fetches ahead once per page load, and doesn’t use it when it’s old', async () => {
    prefetchSleeper()
    await pass(4 * MINUTE)
    prefetchSleeper()
    await pass(SECOND)
    expect(asked).toHaveLength(6)
    renderHook(() => useSleeper())
    await pass(SECOND)
    expect(count('matchups 4')).toBe(2)
  })

  it.each([
    ['a score is saved', () => save(60 * MINUTE)],
    ['the visitor saves data', () => vi.stubGlobal('navigator', { connection: { saveData: true } })],
    ['the link is very slow', () => vi.stubGlobal('navigator', { connection: { effectiveType: 'slow-2g' } })],
    ['the browser is offline', () => vi.stubGlobal('navigator', { onLine: false })],
    ['the tab is hidden', () => { visibility = 'hidden' }],
  ])('fetches nothing ahead when %s', async (_, setUp) => {
    setUp()
    prefetchSleeper()
    await pass(SECOND)
    expect(asked).toEqual([])
  })

  it.each([
    [500, 'opened later', SECOND, 1], ['hang', 'opened later', 6 * SECOND, 1], ['hang', 'opened meanwhile', SECOND, 7],
  ])('gets over a fetch ahead that failed (%s, %s)', async (kind, _, wait, seconds) => {
    fault = (name) => name === 'rosters' ? kind : undefined
    prefetchSleeper()
    await pass(wait)
    fault = () => undefined
    const { result } = renderHook(() => useSleeper())
    await pass(seconds * SECOND)
    expect(result.current).toMatchObject({ error: null, summary: { matchup: { myPoints: 100 } } })
    expect(count('rosters')).toBe(2)
  })

  it('leaves Sleeper alone after a 429 to a fetch ahead too', async () => {
    fault = () => 429
    prefetchSleeper()
    await pass(SECOND)
    prefetchSleeper()
    renderHook(() => useSleeper())
    await pass(50 * SECOND)
    expect(asked).toEqual(['state'])
  })

  it('goes on checking when the clock is set back', async () => {
    const { result } = renderHook(() => useSleeper())
    await pass(SECOND)
    vi.setSystemTime(Date.now() - 24 * 60 * MINUTE)
    await pass(3 * MINUTE + SECOND)
    expect(count('matchups 4')).toBe(2)
    expect(result.current.error).toBeNull()
  })
})
