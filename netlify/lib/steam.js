const STEAM_API = 'https://api.steampowered.com'
const UPSTREAM_TIMEOUT_MS = 8000
const MAX_RECENT_COUNT = 20

const DAY = 24 * 60 * 60

// Each endpoint maps to one Steam Web API call. `maxAge` is the CDN/browser cache
// lifetime. For `staleFor` seconds after it, the CDN answers at once with the old copy and
// asks Steam in the background, so an answer can be `maxAge + staleFor` old:
//   profile  says "Now playing", so two minutes at most.
//   recent   says "in the last two weeks", with no date beside it: a day off, not a week.
//   games    all-time hours barely move, and "Updated" shows their age: a quiet week.
//   level    the same.
export const STEAM_ENDPOINTS = {
  profile: {
    path: '/ISteamUser/GetPlayerSummaries/v0002/',
    params: (steamId) => ({ steamids: steamId }),
    maxAge: 60,
    staleFor: 60,
  },
  recent: {
    path: '/IPlayerService/GetRecentlyPlayedGames/v0001/',
    params: (steamId, count) => ({ steamid: steamId, count }),
    maxAge: 600,
    staleFor: DAY,
  },
  games: {
    path: '/IPlayerService/GetOwnedGames/v0001/',
    params: (steamId) => ({
      steamid: steamId,
      format: 'json',
      include_appinfo: 'true',
      include_played_free_games: 'true',
    }),
    maxAge: 3600,
    staleFor: 7 * DAY,
  },
  level: {
    path: '/IPlayerService/GetSteamLevel/v1/',
    params: (steamId) => ({ steamid: steamId }),
    maxAge: DAY,
    staleFor: 7 * DAY,
  },
}

// Store art. Older games keep their images at fixed paths (`apps/<id>/header.jpg`),
// but newer ones (Nioh 3, for one) are under hashed folders, so the fixed paths 404.
// IStoreBrowseService/GetItems is public (no key) and returns each app's real paths.
const STEAM_ASSET_BASE = 'https://shared.akamai.steamstatic.com/store_item_assets/'
const ART_TIMEOUT_MS = 3000
// The client gives up at 10s, so Steam plus the art lookup must answer well inside it.
const TOTAL_BUDGET_MS = 9000
const MIN_ART_MS = 250
const ART_BATCH_SIZE = 100

// Which apps in a response need art: the player's current game, or every listed game.
function appIdsIn(endpoint, data) {
  if (endpoint === 'profile') return [data.response?.players?.[0]?.gameid].filter(Boolean)
  if (endpoint === 'recent' || endpoint === 'games') return (data.response?.games ?? []).map((game) => game.appid)
  return []
}

function artFromAssets(assets) {
  const format = assets?.asset_url_format
  if (typeof format !== 'string') return null
  const url = (file) => (file ? STEAM_ASSET_BASE + format.replace('${FILENAME}', file) : null)
  // The portrait capsule: legacy apps' 1x file is already 600x900 (their 2x is
  // 1200x1800); hashed ones are 300x450 at 1x, so take their 2x.
  const legacy = assets.library_capsule?.startsWith('library_600x900')
  const capsule = url(legacy ? assets.library_capsule : assets.library_capsule_2x ?? assets.library_capsule)
  const header = url(assets.header)
  return capsule || header ? { capsule, header } : null
}

// appid -> { capsule, header }. Art is a nicety: any failure returns what it has, and
// the client falls back to the fixed paths.
export async function fetchSteamArt(appIds, fetchImpl = fetch, timeoutMs = ART_TIMEOUT_MS) {
  const ids = [...new Set(appIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
  const art = new Map()
  const batches = []
  for (let i = 0; i < ids.length; i += ART_BATCH_SIZE) batches.push(ids.slice(i, i + ART_BATCH_SIZE))

  await Promise.all(batches.map(async (batch) => {
    const url = new URL('/IStoreBrowseService/GetItems/v1/', STEAM_API)
    url.searchParams.set('input_json', JSON.stringify({
      ids: batch.map((appid) => ({ appid })),
      context: { language: 'english', country_code: 'US' },
      data_request: { include_assets: true },
    }))
    try {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) })
      if (!res.ok) throw new Error(`status ${res.status}`)
      const body = await res.json()
      for (const item of body?.response?.store_items ?? []) {
        const entry = artFromAssets(item?.assets)
        if (entry && Number.isInteger(item.appid)) art.set(item.appid, entry)
      }
    } catch (error) {
      console.error('steam-proxy: store art lookup failed', error?.message)
    }
  }))
  return art
}

async function withArt(endpoint, data, fetchImpl, startedAt) {
  const ids = appIdsIn(endpoint, data)
  const timeoutMs = Math.min(ART_TIMEOUT_MS, TOTAL_BUDGET_MS - (Date.now() - startedAt))
  if (ids.length === 0 || timeoutMs < MIN_ART_MS) return data
  const art = await fetchSteamArt(ids, fetchImpl, timeoutMs)
  if (art.size === 0) return data
  const response = { ...data.response }
  if (endpoint === 'profile') {
    response.players = data.response.players.map((player, i) =>
      i === 0 && art.has(Number(player.gameid)) ? { ...player, gameart: art.get(Number(player.gameid)) } : player)
  } else {
    response.games = data.response.games.map((game) => (art.has(game.appid) ? { ...game, art: art.get(game.appid) } : game))
  }
  return { ...data, response }
}

export function clampCount(value) {
  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed)) return 10
  return Math.min(Math.max(parsed, 1), MAX_RECENT_COUNT)
}

// The Steam ID always comes from server config. Accepting it from the query
// string would let anyone spend this API key looking up arbitrary accounts.
export function buildSteamUrl(endpoint, { apiKey, steamId, count }) {
  const definition = STEAM_ENDPOINTS[endpoint]
  if (!definition) return null

  const url = new URL(definition.path, STEAM_API)
  const params = { key: apiKey, ...definition.params(steamId, clampCount(count)) }
  for (const [name, value] of Object.entries(params)) {
    url.searchParams.set(name, String(value))
  }
  return url
}

function json(body, status, extraHeaders = {}) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...extraHeaders },
  })
}

export async function handleSteamRequest(req, { apiKey, steamId, fetchImpl = fetch }) {
  if (req.method !== 'GET') {
    return json({ error: 'Method not allowed' }, 405, { Allow: 'GET' })
  }

  if (!apiKey || !steamId) {
    console.error('steam-proxy: STEAM_API_KEY or STEAM_ID is not configured')
    return json({ error: 'Steam integration is not configured' }, 503)
  }

  const query = new URL(req.url).searchParams
  const endpoint = query.get('endpoint')
  const upstreamUrl = buildSteamUrl(endpoint, { apiKey, steamId, count: query.get('count') })

  if (!upstreamUrl) {
    return json({ error: 'Invalid endpoint', availableEndpoints: Object.keys(STEAM_ENDPOINTS) }, 400)
  }

  // `refresh` is a cache-busting nonce from the Refresh button. Query params are
  // part of Netlify's cache key, so a new value always misses the CDN; the answer
  // is then marked no-store so one visitor's refresh never fills the shared cache.
  const forceRefresh = query.has('refresh')

  const startedAt = Date.now()
  let data
  try {
    const upstream = await fetchImpl(upstreamUrl, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) })
    if (!upstream.ok) {
      // Never echo upstream bodies: Steam error pages can include the request URL (and key).
      console.error(`steam-proxy: ${endpoint} upstream returned ${upstream.status}`)
      return json({ error: 'Steam API error', upstreamStatus: upstream.status }, 502)
    }
    // Parsing is inside the try: the timeout also covers reading the body, and
    // Steam occasionally answers 200 with an HTML error page.
    data = await upstream.json()
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError'
    const invalid = error instanceof SyntaxError
    console.error(
      `steam-proxy: ${endpoint} ${timedOut ? 'timed out' : invalid ? 'returned invalid JSON' : 'request failed'}`,
      error?.message,
    )
    if (timedOut) return json({ error: 'Steam API timed out' }, 504)
    return json({ error: invalid ? 'Steam API returned an invalid response' : 'Steam API unreachable' }, 502)
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    console.error(`steam-proxy: ${endpoint} returned an unexpected JSON shape`)
    return json({ error: 'Steam API returned an invalid response' }, 502)
  }

  data = await withArt(endpoint, data, fetchImpl, startedAt)

  const { maxAge, staleFor } = STEAM_ENDPOINTS[endpoint]
  const cacheHeaders = forceRefresh
    ? { 'Cache-Control': 'no-store' }
    : {
        // Browsers get no stale window. Netlify sends `Age`, so a browser handed an old
        // copy already counts it as expired and asks again next time.
        'Cache-Control': `public, max-age=${maxAge}`,
        // durable: one copy for every edge node, instead of a trip to Steam from each.
        'Netlify-CDN-Cache-Control': `public, durable, max-age=${maxAge}, stale-while-revalidate=${staleFor}`,
        // Only these params select a cached object; `refresh` is listed so a
        // refresh request can never be answered from cache.
        'Netlify-Vary': 'query=endpoint|count|refresh',
      }

  // `timestamp` is when Steam was actually queried. A CDN hit replays it
  // unchanged, so clients use it (not their own clock) to show data age.
  return json({ ...data, _metadata: { endpoint, timestamp: new Date().toISOString() } }, 200, cacheHeaders)
}
