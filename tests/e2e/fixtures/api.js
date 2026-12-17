// Canned answers for the site's functions, served by scripts/serve-dist.js in fixture
// mode, so the browser suite needs no keys, no network, and no Netlify. Shapes follow
// netlify/lib/* and netlify/functions/*. Anything not listed answers 503, which every
// caller already handles (that's the "function failed" path).

const now = () => new Date().toISOString()
const hour = 60 * 60 * 1000

// Always mid-afternoon: sunrise eight hours ago, sunset in three, so the page is in its
// daytime state whenever the suite runs.
function sunTimes() {
  const at = (hours) => Date.now() + hours * hour
  return { sunrise: [at(-8), at(16)], sunset: [at(3), at(27)] }
}

const games = [
  { appid: 1245620, name: 'ELDEN RING', playtime_2weeks: 312, playtime_forever: 14_820 },
  { appid: 1145360, name: 'Hades', playtime_2weeks: 95, playtime_forever: 3_410 },
]

const steam = {
  profile: () => ({
    response: { players: [{ steamid: '0', personaname: 'Azaan', personastate: 1, avatarfull: '', profileurl: 'https://steamcommunity.com/' }] },
  }),
  recent: () => ({ response: { total_count: games.length, games } }),
  games: () => ({ response: { game_count: games.length, games } }),
  level: () => ({ response: { player_level: 24 } }),
}

export function fixtureResponse(method, url) {
  const { pathname, searchParams } = url
  if (pathname === '/api/steam') {
    const build = steam[searchParams.get('endpoint')]
    if (!build) return { status: 400, body: { error: 'Invalid endpoint' } }
    return { status: 200, body: { ...build(), _metadata: { endpoint: searchParams.get('endpoint'), timestamp: now() } } }
  }
  if (pathname === '/.netlify/functions/weather') {
    return { status: 200, body: { temp: 47, condition: 'Clouds', icon: 'cloud', text: 'Partly Cloudy', ...sunTimes() } }
  }
  if (pathname === '/api/reading') {
    return {
      status: 200,
      body: { reading: { title: 'Designing Data-Intensive Applications', by: 'Martin Kleppmann', url: 'https://hardcover.app/', progress: 42 } },
    }
  }
  if (pathname === '/api/finishers') {
    return method === 'POST' ? { status: 200, body: { count: 8 } } : { status: 200, body: { count: 7 } }
  }
  if (pathname === '/api/nfl-players') return { status: 200, body: { players: {} } }
  // Contact stays a failure on purpose: a test must never look like it sent mail.
  return { status: 503, body: { error: 'Not available in the local test server' } }
}
