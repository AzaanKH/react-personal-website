// Dev only (break-ui): ?data=worst | empty | one | real swaps the data behind Home's two
// status corners and the room's book cards for worst-case fixtures, at the same
// boundaries the real data comes through: /api/reading, the weather function, Sleeper's
// schedule (fetch), and BOOKS in src/data/room.js (globalThis.__breakUiBooks). A plain
// DOM switch at the top of the page flips it; the choice is kept in sessionStorage so
// in-app navigation (which drops the query) keeps it, for this tab only. The stores cache
// what they're given in localStorage, so a fake answer would outlive the tab: a fixture
// mode leaves a mark there, and the next real-data load (any tab) clears the caches. The whole module is dead code in a
// build (import.meta.env.DEV is false), so none of it ships.

const MODES = ['real', 'worst', 'empty', 'one']
const CACHES = ['reading_v1', 'game_day_v1', 'weather_cache']
const KEY = 'break-ui'
// In localStorage while the caches may hold fixture data.
const DIRTY = 'break-ui-dirty'

function clearCaches() {
  for (const key of CACHES) localStorage.removeItem(key)
}

const seattleToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now())

const FIXTURES = {
  // Longest realistic: a real off-shelf book with a long full title (Hardcover returns the
  // subtitle too) and three authors, at 0%; an away game in progress against the team
  // with the longest name; a three-digit heat-dome temperature in a thunderstorm; three
  // more books on the shelf, one with a missing cover and a long spine label.
  worst: {
    reading: {
      title: 'Accelerate: The Science of Lean Software and DevOps: Building and Scaling High Performing Technology Organizations',
      by: 'Nicole Forsgren PhD, Jez Humble, and Gene Kim',
      url: 'https://hardcover.app/books/accelerate',
      progress: 0,
    },
    game: { home: 'WAS', away: 'SEA', status: 'in_game' },
    weather: { temp: 104, condition: 'Thunderstorm', icon: 'thunderstorm', text: 'Thunderstorm with Hail' },
    books: [
      {
        id: 'design-patterns',
        title: 'Design Patterns: Elements of Reusable Object-Oriented Software',
        by: 'Erich Gamma, Richard Helm, Ralph Johnson, and John M. Vlissides',
        edition: '1st edition, 39th printing',
        cover: 'design-patterns-missing',
        line: 'I picked this up after an internship where every second class was a FactoryProvider, and I wanted to know which of those patterns earn their place and which are there because someone read this book. It is older than I am and half of it is still the vocabulary every code review uses, which is either a compliment to the authors or a warning about the rest of us.',
        spine: { label: 'Design Patterns: Elements of Reusable Object-Oriented Software', bg: '#7a1f1f', fg: '#f4f1e8' },
      },
      {
        id: 'accelerate-book',
        title: 'Accelerate: The Science of Lean Software and DevOps',
        by: 'Nicole Forsgren PhD, Jez Humble, and Gene Kim',
        cover: 'accelerate-missing',
        spine: { label: 'Accelerate', bg: '#e9e4d4', fg: '#1d1d1d' },
      },
      {
        id: 'sicp',
        title: 'SICP',
        by: 'Harold Abelson, Gerald Jay Sussman, and Julie Sussman',
        cover: 'sicp-missing',
        spine: { label: 'SICP', bg: '#4b2a6b', fg: '#f4f1e8' },
      },
    ],
  },
  // Nothing to show: nothing marked Currently Reading, the weather function down, no game.
  empty: { reading: null, game: null, weather: 'down', books: [] },
  // Single values: a one-word title by one author at 1%, a pre-game home game against the
  // shortest team name, and a one-digit temperature.
  one: {
    reading: { title: 'Dune', by: 'Frank Herbert', url: 'https://hardcover.app/books/dune', progress: 1 },
    game: { home: 'SEA', away: 'SF', status: 'pre_game' },
    weather: { temp: 9, condition: 'Snow', icon: 'snow', text: 'Light Snow' },
    books: [],
  },
}

function readMode() {
  const fromUrl = new URLSearchParams(window.location.search).get('data')
  let stored = null
  try {
    stored = sessionStorage.getItem(KEY)
  } catch {
    // Storage blocked: the URL alone decides.
  }
  const mode = MODES.includes(fromUrl) ? fromUrl : MODES.includes(stored) ? stored : 'real'
  try {
    if (fromUrl && fromUrl !== stored) {
      // A new choice: drop the cached answers, so every store asks (the stubs below) again.
      sessionStorage.setItem(KEY, mode)
      clearCaches()
    }
    if (mode === 'real') {
      if (localStorage.getItem(DIRTY)) clearCaches()
      localStorage.removeItem(DIRTY)
    } else {
      localStorage.setItem(DIRTY, '1')
    }
  } catch {
    // Storage blocked: nothing is cached either.
  }
  return mode
}

function stubFetch(fixture) {
  const realFetch = window.fetch.bind(window)
  const json = (body, status = 200) => Promise.resolve(Response.json(body, { status }))
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url
    if (url.includes('/api/reading')) return json({ reading: fixture.reading, timestamp: new Date().toISOString() })
    if (url.includes('/.netlify/functions/weather')) {
      return fixture.weather === 'down' ? json({ error: 'Weather unavailable' }, 503) : json(fixture.weather)
    }
    if (url.includes('api.sleeper.app/schedule/nfl/')) {
      // The real schedule, with the team's games replaced by the fixture's (today's date).
      const response = await realFetch(input, init)
      const schedule = await response.json()
      const others = Array.isArray(schedule) ? schedule.filter((game) => game.home !== 'SEA' && game.away !== 'SEA') : []
      const ours = fixture.game ? [{ ...fixture.game, date: seattleToday(), week: 1, game_id: 'break-ui' }] : []
      return json([...others, ...ours])
    }
    return realFetch(input, init)
  }
}

function mountSwitch(mode) {
  const bar = document.createElement('nav')
  bar.setAttribute('aria-label', 'Break UI data (dev only)')
  // Anything but real data gets an orange outline, so a fake page can't pass for the real one.
  bar.style.cssText =
    `${mode === 'real' ? '' : 'outline:2px solid #f0712d;'}position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:2147483647;display:flex;gap:2px;padding:3px;border-radius:999px;background:#e5e5e5;font:500 12px/1 system-ui,sans-serif;box-shadow:0 1px 3px #0003`
  const labels = { real: 'Real data', worst: 'Worst case', empty: 'Empty', one: 'One' }
  for (const value of MODES) {
    const link = document.createElement('a')
    const url = new URL(window.location.href)
    url.searchParams.set('data', value)
    link.href = url.pathname + url.search + url.hash
    link.textContent = labels[value]
    if (value === mode) link.setAttribute('aria-current', 'true')
    link.style.cssText = `padding:6px 10px;border-radius:999px;text-decoration:none;color:#111;${value === mode ? 'background:#fff;box-shadow:0 1px 2px #0002' : ''}`
    // Build the link at click time so it keeps the current path after in-app navigation.
    link.addEventListener('click', (event) => {
      event.preventDefault()
      const next = new URL(window.location.href)
      next.searchParams.set('data', value)
      window.location.assign(next)
    })
    bar.append(link)
  }
  const add = () => document.body.append(bar)
  if (document.body) add()
  else document.addEventListener('DOMContentLoaded', add)
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  const mode = readMode()
  const fixture = FIXTURES[mode]
  if (fixture) {
    globalThis.__breakUiBooks = fixture.books
    stubFetch(fixture)
  }
  if (fixture || new URLSearchParams(window.location.search).has('data')) mountSwitch(mode)
}
