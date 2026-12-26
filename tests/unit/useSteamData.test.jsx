import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useSteamData } from '../../src/hooks/useSteamData'

const ENDPOINTS = ['profile', 'recent']
const profile = (name) => Response.json({ response: { players: [{ personaname: name, personastate: 1 }] } })
const recent = () => Response.json({ response: { games: [{ appid: 1, name: 'Hades', playtime_2weeks: 90 }] } })

function routeFetch(handlers) {
  return vi.fn(async (url) => {
    const endpoint = new URL(url, 'https://x.test').searchParams.get('endpoint')
    return handlers[endpoint]()
  })
}

describe('useSteamData', () => {
  it('loads every endpoint through the /api/steam proxy', async () => {
    const fetchMock = routeFetch({ profile: () => profile('azaan'), recent })
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() => useSteamData(ENDPOINTS))
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.steamData.profile.personaname).toBe('azaan')
    expect(result.current.steamData.recentGames).toHaveLength(1)
    expect(result.current.error).toBeNull()
    expect(result.current.partialFailure).toBe(false)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/steam?endpoint=profile',
      '/api/steam?endpoint=recent',
    ])
  })

  it('exposes partial failures instead of hiding them', async () => {
    vi.stubGlobal('fetch', routeFetch({
      profile: () => Response.json({ error: 'Steam API timed out' }, { status: 504 }),
      recent,
    }))

    const { result } = renderHook(() => useSteamData(ENDPOINTS))
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.partialFailure).toBe(true)
    expect(result.current.errors).toEqual({ profile: 'Steam API timed out' })
    expect(result.current.error).toBeNull()
    expect(result.current.steamData.recentGames).toHaveLength(1)
  })

  it('reports a full failure as an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))

    const { result } = renderHook(() => useSteamData(ENDPOINTS))
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.error).toMatch(/unavailable/)
  })

  it('refetch bypasses caches and updates the data', async () => {
    let name = 'before'
    const fetchMock = routeFetch({ profile: () => profile(name), recent })
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() => useSteamData(ENDPOINTS))
    await waitFor(() => expect(result.current.steamData.profile?.personaname).toBe('before'))

    name = 'after'
    act(() => result.current.refetch())
    expect(result.current.refreshing).toBe(true)

    await waitFor(() => expect(result.current.steamData.profile.personaname).toBe('after'))
    expect(result.current.refreshing).toBe(false)
    const [url, init] = fetchMock.mock.calls.at(-1)
    expect(init.cache).toBe('no-store')
    expect(new URL(url, 'https://x.test').searchParams.get('refresh')).toMatch(/^\d+$/)
  })

  it('uses a new refresh nonce on every refresh', async () => {
    const fetchMock = routeFetch({ profile: () => profile('x'), recent })
    vi.stubGlobal('fetch', fetchMock)
    const nonces = () => fetchMock.mock.calls
      .map(([url]) => new URL(url, 'https://x.test').searchParams.get('refresh'))
      .filter(Boolean)

    const { result } = renderHook(() => useSteamData(['profile']))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(nonces()).toEqual([])

    act(() => result.current.refetch())
    await waitFor(() => expect(result.current.refreshing).toBe(false))
    act(() => result.current.refetch())
    await waitFor(() => expect(result.current.refreshing).toBe(false))

    expect(nonces()).toHaveLength(2)
    expect(new Set(nonces()).size).toBe(2)
  })

  it('reports freshness from the server timestamp, not the time of the response', async () => {
    // A CDN hit replays the body cached when Steam was last queried.
    const steamQueriedAt = new Date(Date.now() - 45_000).toISOString()
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({
      response: { players: [{ personaname: 'azaan' }] },
      _metadata: { endpoint: 'profile', timestamp: steamQueriedAt },
    })))

    const { result } = renderHook(() => useSteamData(['profile']))
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.lastUpdated).toBe(Date.parse(steamQueriedAt))
  })

  it('reports the oldest timestamp when endpoints differ in age', async () => {
    const old = new Date(Date.now() - 5 * 60_000).toISOString()
    const fresh = new Date().toISOString()
    vi.stubGlobal('fetch', routeFetch({
      profile: () => Response.json({ response: { players: [{}] }, _metadata: { timestamp: fresh } }),
      recent: () => Response.json({ response: { games: [] }, _metadata: { timestamp: old } }),
    }))

    const { result } = renderHook(() => useSteamData(ENDPOINTS))
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.lastUpdated).toBe(Date.parse(old))
  })

  it('serves fresh cached data without a network request', async () => {
    const fetchMock = routeFetch({ profile: () => profile('cached'), recent })
    vi.stubGlobal('fetch', fetchMock)
    const first = renderHook(() => useSteamData(ENDPOINTS))
    await waitFor(() => expect(first.result.current.loading).toBe(false))
    first.unmount()
    fetchMock.mockClear()

    const { result } = renderHook(() => useSteamData(ENDPOINTS))
    expect(result.current.loading).toBe(false)
    expect(result.current.usingCache).toBe(true)
    expect(result.current.steamData.profile.personaname).toBe('cached')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('aborts in-flight requests on unmount', async () => {
    let signal
    vi.stubGlobal('fetch', vi.fn((url, init) => {
      signal = init.signal
      return new Promise(() => {})
    }))

    const { unmount } = renderHook(() => useSteamData(['profile']))
    await waitFor(() => expect(signal).toBeDefined())
    unmount()

    expect(signal.aborted).toBe(true)
  })

  describe('with an expired cache', () => {
    const DAY = 24 * 60 * 60 * 1000
    const save = (endpoint, response, age) =>
      localStorage.setItem(`steam_cache_${endpoint}`, JSON.stringify({ data: { response }, timestamp: Date.now() - age }))
    const ALL = ['profile', 'recent', 'games']
    const hang = () => new Promise(() => {})

    it('shows the old games while it asks again, but never an old "Now playing"', () => {
      save('profile', { players: [{ gameextrainfo: 'Hades' }] }, 2 * 60_000)
      save('recent', { games: [{ appid: 1 }] }, DAY)
      save('games', { games: [{ appid: 1 }, { appid: 2 }] }, DAY)
      const fetchMock = vi.fn(hang)
      vi.stubGlobal('fetch', fetchMock)

      const { result } = renderHook(() => useSteamData(ALL))
      expect(result.current.steamData.recentGames).toHaveLength(1)
      expect(result.current.steamData.gameLibrary).toHaveLength(2)
      expect(result.current.steamData.profile).toBeUndefined()
      expect(result.current.lastUpdated).toBeLessThan(Date.now() - DAY + 1000)
      expect(fetchMock).toHaveBeenCalledTimes(3)
    })

    it('keeps the old games, and their age, when every call fails', async () => {
      save('recent', { games: [{ appid: 1 }] }, DAY)
      save('games', { games: [{ appid: 2 }] }, DAY)
      vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))

      const { result } = renderHook(() => useSteamData(ALL))
      await waitFor(() => expect(Object.keys(result.current.errors)).toEqual(ALL))
      expect(result.current.steamData.recentGames).toEqual([{ appid: 1 }])
      expect(result.current.steamData.gameLibrary).toEqual([{ appid: 2 }])
      expect(result.current.partialFailure).toBe(true)
      expect(result.current.error).toBeNull()
      expect(result.current.lastUpdated).toBeLessThan(Date.now() - DAY + 1000)
    })

    it('leaves out "the last two weeks" once they are over', () => {
      save('recent', { games: [{ appid: 1 }] }, 15 * DAY)
      save('games', { games: [{ appid: 1 }] }, 15 * DAY)
      vi.stubGlobal('fetch', vi.fn(hang))

      const { result } = renderHook(() => useSteamData(ALL))
      expect(result.current.steamData.recentGames).toBeUndefined()
      expect(result.current.steamData.gameLibrary).toHaveLength(1)
    })

    it.each([
      'not json', 'null', '{}', '{"data":{"response":{}}}',
      ...['{"a":1}', '[null]'].map((games) => `{"data":{"response":{"games":${games}}},"timestamp":${Date.now()}}`),
    ])('asks again for a corrupt entry: %s', async (entry) => {
      localStorage.setItem('steam_cache_recent', entry)
      vi.stubGlobal('fetch', vi.fn(async () => recent()))

      const { result } = renderHook(() => useSteamData(['recent']))
      expect(result.current.steamData.recentGames).toBeUndefined()
      await waitFor(() => expect(result.current.steamData.recentGames).toHaveLength(1))
    })
  })

  it('shows each answer as it lands instead of waiting for the slowest', async () => {
    vi.stubGlobal('fetch', routeFetch({ recent, games: () => new Promise(() => {}) }))

    const { result } = renderHook(() => useSteamData(['recent', 'games']))
    await waitFor(() => expect(result.current.steamData.recentGames).toHaveLength(1))
    expect(result.current.loading).toBe(true)
    expect(result.current.steamData.gameLibrary).toBeUndefined()
    // And it's saved by then, so leaving before the slow one lands doesn't lose it.
    expect(localStorage.getItem('steam_cache_recent')).toContain('Hades')
  })

  it('ignores an answer that a refresh has replaced', async () => {
    const answers = []
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => answers.push(resolve))))
    const { result } = renderHook(() => useSteamData(['profile']))
    act(() => result.current.refetch())
    await waitFor(() => expect(answers).toHaveLength(2))

    await act(async () => answers[1](profile('new')))
    await act(async () => answers[0](profile('old')))
    expect(result.current.steamData.profile.personaname).toBe('new')
    expect(result.current.refreshing).toBe(false)
  })

  it('still shows the games when nothing can be saved', async () => {
    onTestFinished(() => { vi.restoreAllMocks() })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    vi.stubGlobal('fetch', routeFetch({ profile: () => profile('azaan'), recent }))

    const { result } = renderHook(() => useSteamData(ENDPOINTS))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.steamData.recentGames).toHaveLength(1)
  })
})
