import { describe, expect, it, vi } from 'vitest'
import { buildSteamUrl, clampCount, fetchSteamArt, handleSteamRequest } from '../../netlify/lib/steam.js'

const STEAM_ID = '76561198000000000'
const options = (overrides = {}) => ({
  apiKey: 'secret-key',
  steamId: STEAM_ID,
  fetchImpl: vi.fn(async () => Response.json({ response: { players: [{ steamid: STEAM_ID }] } })),
  ...overrides,
})
const get = (query) => new Request(`https://azaankhalfe.netlify.app/api/steam?${query}`)

describe('steam proxy', () => {
  it('always uses the configured Steam ID, ignoring any steamid parameter', async () => {
    const opts = options()
    const res = await handleSteamRequest(get('endpoint=profile&steamid=76561190000000001'), opts)

    expect(res.status).toBe(200)
    const upstream = opts.fetchImpl.mock.calls[0][0]
    expect(upstream.searchParams.get('steamids')).toBe(STEAM_ID)
    expect(upstream.toString()).not.toContain('76561190000000001')
  })

  it('cannot be used to inject extra upstream parameters', () => {
    const url = buildSteamUrl('recent', { apiKey: 'k', steamId: STEAM_ID, count: '5&key=attacker' })
    expect(url.searchParams.getAll('key')).toEqual(['k'])
    expect(url.searchParams.get('count')).toBe('5')
  })

  it.each([
    ['0', 1], ['1000', 20], [null, 10],
  ])('clamps count %s to %s', (input, expected) => {
    expect(clampCount(input)).toBe(expected)
  })

  it('rejects unknown endpoints', async () => {
    const res = await handleSteamRequest(get('endpoint=GetFriendList'), options())
    expect(res.status).toBe(400)
  })

  it('rejects non-GET methods', async () => {
    const res = await handleSteamRequest(new Request('https://x.test/api/steam', { method: 'POST' }), options())
    expect(res.status).toBe(405)
  })

  it('returns 503 without leaking details when unconfigured', async () => {
    const res = await handleSteamRequest(get('endpoint=profile'), options({ apiKey: undefined }))
    expect(res.status).toBe(503)
  })

  it('maps upstream timeouts to 504', async () => {
    const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    const res = await handleSteamRequest(
      get('endpoint=profile'),
      options({ fetchImpl: vi.fn(async () => { throw timeout }) }),
    )
    expect(res.status).toBe(504)
  })

  it('does not echo upstream error bodies (which may contain the key)', async () => {
    const fetchImpl = vi.fn(async () => new Response('Forbidden: key=secret-key', { status: 403 }))
    const res = await handleSteamRequest(get('endpoint=profile'), options({ fetchImpl }))

    expect(res.status).toBe(502)
    expect(await res.text()).not.toContain('secret-key')
  })

  it('caches profile responses briefly and adds metadata', async () => {
    const res = await handleSteamRequest(get('endpoint=profile'), options())
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=60')
    expect(res.headers.get('Netlify-Vary')).toBe('query=endpoint|count|refresh')
    const body = await res.json()
    expect(body._metadata.endpoint).toBe('profile')
    expect(Number.isNaN(Date.parse(body._metadata.timestamp))).toBe(false)
  })

  it('never caches a forced refresh', async () => {
    const res = await handleSteamRequest(get('endpoint=profile&refresh=1712345678'), options())
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(res.headers.get('Netlify-Vary')).toBeNull()
  })

  it('returns a JSON 502 when Steam answers 200 with a non-JSON body', async () => {
    const fetchImpl = vi.fn(async () => new Response('<html>Service Unavailable</html>', { status: 200 }))
    const res = await handleSteamRequest(get('endpoint=profile'), options({ fetchImpl }))

    expect(res.status).toBe(502)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(await res.json()).toEqual({ error: 'Steam API returned an invalid response' })
  })

  it('returns a JSON 502 when Steam answers with a non-object JSON body', async () => {
    const fetchImpl = vi.fn(async () => Response.json(null))
    const res = await handleSteamRequest(get('endpoint=profile'), options({ fetchImpl }))
    expect(res.status).toBe(502)
  })

  it('maps a timeout while reading the body to a JSON 504', async () => {
    const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    const upstream = { ok: true, status: 200, json: vi.fn(async () => { throw timeout }) }
    const res = await handleSteamRequest(get('endpoint=profile'), options({ fetchImpl: vi.fn(async () => upstream) }))

    expect(res.status).toBe(504)
    expect(await res.json()).toEqual({ error: 'Steam API timed out' })
  })

  it('maps a dropped connection while reading the body to a JSON 502', async () => {
    const upstream = { ok: true, status: 200, json: vi.fn(async () => { throw new TypeError('terminated') }) }
    const res = await handleSteamRequest(get('endpoint=profile'), options({ fetchImpl: vi.fn(async () => upstream) }))

    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({ error: 'Steam API unreachable' })
  })

  describe('store art', () => {
    const storeItems = () => Response.json({
      response: {
        store_items: [
          {
            appid: 3681010,
            assets: {
              asset_url_format: 'steam/apps/3681010/${FILENAME}?t=1772090941',
              header: 'a212/header.jpg',
              library_capsule: 'a6c0/library_capsule.jpg',
              library_capsule_2x: 'a6c0/library_capsule_2x.jpg',
            },
          },
          {
            appid: 10,
            assets: {
              asset_url_format: 'steam/apps/10/${FILENAME}?t=1',
              header: 'header.jpg',
              library_capsule: 'library_600x900.jpg',
              library_capsule_2x: 'library_600x900_2x.jpg',
            },
          },
        ],
      },
    })
    const base = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps'

    it('resolves hashed paths, preferring a 600x900 capsule', async () => {
      const art = await fetchSteamArt([3681010, 10], vi.fn(async () => storeItems()))
      expect(art.get(3681010)).toEqual({
        capsule: `${base}/3681010/a6c0/library_capsule_2x.jpg?t=1772090941`,
        capsuleSmall: `${base}/3681010/a6c0/library_capsule.jpg?t=1772090941`,
        header: `${base}/3681010/a212/header.jpg?t=1772090941`,
      })
      expect(art.get(10).capsule).toBe(`${base}/10/library_600x900.jpg?t=1`)
      // Its 1x file is already as small as a tile needs, so there's no smaller one.
      expect(art.get(10)).not.toHaveProperty('capsuleSmall')
    })

    it('adds art to recently played games', async () => {
      const fetchImpl = vi.fn(async (url) => (String(url).includes('GetItems')
        ? storeItems()
        : Response.json({ response: { games: [{ appid: 3681010, name: 'Nioh 3' }, { appid: 99, name: 'Unlisted' }] } })))
      const res = await handleSteamRequest(get('endpoint=recent'), options({ fetchImpl }))
      const { response } = await res.json()
      expect(response.games[0].art.capsule).toContain('/3681010/a6c0/')
      expect(response.games[1].art).toBeUndefined()
      const lookup = JSON.parse(new URL(fetchImpl.mock.calls[1][0]).searchParams.get('input_json'))
      expect(lookup.ids).toEqual([{ appid: 3681010 }, { appid: 99 }])
    })

    it('skips the art lookup when Steam itself was slow, so the client never times out', async () => {
      const now = vi.spyOn(Date, 'now').mockReturnValue(0)
      const fetchImpl = vi.fn(async () => {
        now.mockReturnValue(8900)
        return Response.json({ response: { games: [{ appid: 3681010, name: 'Nioh 3' }] } })
      })
      const res = await handleSteamRequest(get('endpoint=recent'), options({ fetchImpl }))
      expect(res.status).toBe(200)
      expect(fetchImpl).toHaveBeenCalledTimes(1)
    })

    it('still answers when the art lookup fails', async () => {
      const fetchImpl = vi.fn(async (url) => (String(url).includes('GetItems')
        ? new Response('nope', { status: 500 })
        : Response.json({ response: { games: [{ appid: 3681010, name: 'Nioh 3' }] } })))
      const res = await handleSteamRequest(get('endpoint=recent'), options({ fetchImpl }))
      expect(res.status).toBe(200)
      expect((await res.json()).response.games[0].art).toBeUndefined()
    })
  })
})
