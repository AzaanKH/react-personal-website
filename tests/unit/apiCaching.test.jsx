import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { handleSteamRequest } from '../../netlify/lib/steam'
import { handleNflPlayersRequest } from '../../netlify/lib/nflPlayers'
import { handleReadingRequest } from '../../netlify/lib/reading'
import { handler as weatherHandler } from '../../netlify/functions/weather'
import { loadNflPlayers, PLAYERS_TTL_MS, resetNflPlayersCache } from '../../src/lib/nflPlayers'
import useCurrentRead, { resetCurrentRead } from '../../src/lib/currentRead'
import { useSteamData } from '../../src/hooks/useSteamData'

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const CDN = 'Netlify-CDN-Cache-Control'
const request = (path) => new Request(`https://example.com${path}`)

const steam = (query) => (fetchImpl) => handleSteamRequest(request(`/api/steam?endpoint=${query}`), { apiKey: 'k', steamId: '1', fetchImpl })
const nflPlayers = (fetchImpl) => handleNflPlayersRequest(request('/api/nfl-players'), { fetchImpl })
const reading = (fetchImpl) => handleReadingRequest(request('/api/reading'), { token: 't', userId: '1', fetchImpl })
const weather = async (fetchImpl) => {
  vi.stubGlobal('fetch', fetchImpl)
  const { body, statusCode, headers } = await weatherHandler({ httpMethod: 'GET' })
  return new Response(body, { status: statusCode, headers })
}

const steamAnswer = { response: { games: [], players: [{}], player_level: 1 } }
const readingAnswer = { data: { user_books: [] } }
const weatherAnswer = { current: { temperature_2m: 45, weather_code: 3 } }

const ENDPOINTS = [
  { name: 'steam profile', call: steam('profile'), answer: steamAnswer, fresh: MINUTE, stale: MINUTE },
  { name: 'steam recent', call: steam('recent'), answer: steamAnswer, fresh: 10 * MINUTE, stale: DAY },
  { name: 'steam games', call: steam('games'), answer: steamAnswer, fresh: HOUR, stale: 7 * DAY },
  { name: 'steam level', call: steam('level'), answer: steamAnswer, fresh: DAY, stale: 7 * DAY },
  { name: 'nfl-players', call: nflPlayers, answer: {}, fresh: DAY, stale: 7 * DAY },
  { name: 'reading', call: reading, answer: readingAnswer, fresh: HOUR, stale: 7 * DAY },
  { name: 'weather', call: weather, answer: weatherAnswer, fresh: 15 * MINUTE, stale: 45 * MINUTE },
]

// Never answers, but honours the caller's signal as fetch does.
const hangs = (_url, { signal } = {}) => new Promise((_resolve, reject) => {
  signal?.addEventListener('abort', () => reject(signal.reason))
})
const FAILURES = [
  ['a 429', async () => new Response('slow down', { status: 429 })],
  ['a 500', async () => new Response('', { status: 500 })],
  ['bad JSON', async () => new Response('<html>', { status: 200 })],
  ['a hang', hangs],
]

describe.each(ENDPOINTS)('$name on the CDN', ({ call, answer, fresh, stale }) => {
  it('is shared by every edge node and served old while it refreshes', async () => {
    const response = await call(async () => Response.json(answer))
    expect(response.status).toBe(200)
    const directives = response.headers.get(CDN)?.split(', ').sort()
    expect(directives).toEqual(['durable', `max-age=${fresh}`, 'public', `stale-while-revalidate=${stale}`])
    // The browser's own cache gets no stale window.
    expect(response.headers.get('Cache-Control')).not.toContain('stale')
  })

  it.each(FAILURES)('answers %s with an error the CDN does not store', async (_name, fetchImpl) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const timeout = AbortSignal.timeout
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => timeout.call(AbortSignal, 10))
    const response = await call(fetchImpl)
    expect(response.status).toBeGreaterThanOrEqual(502)
    // Storing it would replace the last good answer, which is still being served.
    const browser = response.headers.get('Cache-Control')
    expect(response.headers.get(CDN) ?? browser).toBe('no-store')
    expect(Number(browser.match(/max-age=(\d+)/)?.[1] ?? 0)).toBeLessThanOrEqual(5 * MINUTE)
  })
})

it('keeps a Steam refresh out of the shared cache', async () => {
  const response = await steam('games&refresh=1')(async () => Response.json(steamAnswer))
  expect(response.headers.get('Cache-Control')).toBe('no-store')
  expect(response.headers.get(CDN)).toBeNull()
})

describe('an old answer from the CDN', () => {
  const weekAgo = () => new Date(Date.now() - 7 * DAY * 1000).toISOString()

  afterEach(() => {
    resetNflPlayersCache()
    resetCurrentRead()
  })

  it('is shown, then player names are asked for again rather than kept another day', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ players: { 1: ['Old', 'QB', 'KC'] }, timestamp: weekAgo() }))
      .mockResolvedValueOnce(Response.json({ players: { 1: ['New', 'QB', 'KC'] }, timestamp: new Date().toISOString() }))
    vi.stubGlobal('fetch', fetchMock)
    expect((await loadNflPlayers())[1][0]).toBe('Old')
    expect((await loadNflPlayers())[1][0]).toBe('New')
    expect((await loadNflPlayers())[1][0]).toBe('New')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('trusts a server clock that runs ahead no longer than a day', async () => {
    const ahead = new Date(Date.now() + 5 * PLAYERS_TTL_MS).toISOString()
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ players: {}, timestamp: ahead })))
    await loadNflPlayers()
    expect(JSON.parse(localStorage.getItem('nfl_players_v1')).savedAt).toBeLessThanOrEqual(Date.now())
  })

  it('is shown once as the current book, then asked for again on the next visit', async () => {
    const fetchMock = vi.fn(async () => Response.json({ reading: { title: 'Old Book' }, timestamp: weekAgo() }))
    vi.stubGlobal('fetch', fetchMock)
    for (const visit of [1, 2]) {
      const { result, unmount } = renderHook(useCurrentRead)
      await waitFor(() => expect(result.current.title).toBe('Old Book'))
      expect(fetchMock).toHaveBeenCalledTimes(visit)
      unmount()
      resetCurrentRead()
    }
  })

  it('does not make the Steam hook ask in a loop, and keeps its real age', async () => {
    const timestamp = weekAgo()
    const fetchMock = vi.fn(async () => Response.json({ response: { games: [] }, _metadata: { timestamp } }))
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(() => useSteamData(['recent', 'games']))
    await waitFor(() => expect(result.current.loading).toBe(false))
    rerender()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(result.current.lastUpdated).toBe(Date.parse(timestamp))
  })
})
