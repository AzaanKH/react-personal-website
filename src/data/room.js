// Everything in the room (/room): its four walls and every object you can click. Plain
// data (no JSX), like projects.js, so the prerender can render it without a browser.
//
// Lines in `line` are Azaan's own words, lightly edited. `facts` are short key/value rows
// on the card. `stage` is what the card shows next to the text:
//   model  a .glb in public/room/models (see credits.json for each one's author/licence)
//   pc     the PC, built in code (components/room/stages/pcScene.js)
//   headset and plush use the same geometry as their studio props
//   photos My own photos, with optional custom 3D models and matching camera angles
//   clip   a looping screen recording
//   poster a movie/game poster from TMDB or IGDB (same entries as the shelves on the page), or a
//          book cover in public/room/books
// The newer shelf posters, and Coding Interview Patterns, have no `line` yet (Azaan's words to come).
// Console and object art in the room is drawn as generic shapes, never brand replicas.

import { formatHours, igdbCover, PLATFORM_LABELS, steamArt, steamHeader, steamPoster, steamStoreUrl, tmdbPoster } from '../lib/posters'
import interests from './interests.json'
import status from './status.json'
import { teamName } from '../lib/gameDay'

// The books on the shelf. `spine` is how the studio draws each one. What's being read
// comes from Hardcover (src/lib/currentRead.js), with status.json's `reading.book` as the
// fallback; a Hardcover book on this shelf is shown with the title and authors from here.
// Add `hardcover: '<slug>'` (from hardcover.app/books/<slug>) if its title doesn't match.
export const BOOKS = [
  { id: 'sdi-1', title: 'System Design Interview, Vol. 1', by: 'Alex Xu', edition: '2nd edition', cover: 'system-design-interview-1', line: 'It taught me the building blocks that go into system design, and how to reason through the trade offs between them.', spine: { label: 'System Design Interview', bg: '#2f3466', fg: '#f4f1e8' } },
  { id: 'sdi-2', title: 'System Design Interview, Vol. 2', by: 'Alex Xu and Sahn Lam', cover: 'system-design-interview-2', line: 'The first volume was a great introduction. This one takes apart systems millions of people use every day, and how they work fascinates me.', spine: { label: 'System Design Interview 2', bg: '#1f9e76', fg: '#f4f1e8' } },
  { id: 'coding-patterns', title: 'Coding Interview Patterns', by: 'Alex Xu and Shaun Gunawardane', cover: 'coding-interview-patterns', spine: { label: 'Coding Interview Patterns', bg: '#f0712d', fg: '#2a1a10' } },
  { id: 'ddia', link: { page: 'projects', slug: 'paxos', label: 'My Paxos case study' }, title: 'Designing Data-Intensive Applications', by: 'Martin Kleppmann and Chris Riccomini', edition: '2nd edition', cover: 'ddia-2', line: 'Distributed systems was one of my favorite subjects at UW. The chapters on replication and consensus take me back to building a key-value store that had to keep working through a network split.', spine: { label: 'Designing Data-Intensive Apps', bg: '#efede6', fg: '#a3242b' } },
  { id: 'k8s-book', title: 'The Kubernetes Book', by: 'Nigel Poulton and Pushkar Joglekar', edition: '2025 edition', cover: 'kubernetes-book-2025', line: 'I wanted to understand how applications scale, how to actually work with Kubernetes, and what all its terminology means.', spine: { label: 'The Kubernetes Book', bg: '#163b5f', fg: '#f4f1e8' } },
  // Dev only: ?data=worst adds worst-case books (src/dev/breakUi.js). Always empty in a build.
  ...(import.meta.env.DEV ? (globalThis.__breakUiBooks ?? []) : []),
]

// status.json's current read: a BOOKS entry plus `progress` (0-100), or null if it names none.
// It's the fallback (and the prerender's answer); pages use useCurrentRead() instead.
const readingBook = BOOKS.find((book) => book.id === status.reading?.book)
export const CURRENT_READ = readingBook ? { ...readingBook, progress: status.reading.progress ?? null } : null

// The room directory and its matching camera views.
// `homePin`: what Home's label adds (dropped on the smallest phones) and where it links.
export const WALLS = [
  { id: 'screen', name: 'TV', title: 'TV and consoles', blurb: 'My full movie library, shows, anime, consoles and fantasy football.' },
  { id: 'shelf', name: 'Shelf', title: 'The shelf', blurb: 'Books, keepsakes and my favorite movies and games.' },
  { id: 'desk', name: 'Desk', homePin: { also: 'Projects', hash: 'desk-projects' }, title: 'The desk', blurb: 'My PC, Steam games, setup and projects.' },
  { id: 'window', name: 'Window', title: 'Out the window', blurb: 'The Seattle skyline, local weather and contact links.' },
].map((wall, index) => ({ ...wall, num: String(index + 1).padStart(2, '0') }))

const MODEL = (file, extra = {}) => ({ type: 'model', src: `/room/models/${file}`, file, ...extra })

// Which interests.json entry a card is about, e.g. "movies:tmdb:155" or "games:steam:1245620".
// Shelf objects carry one as `source`, so a poster for the same entry opens their card.
const gameKey = ({ appid, igdbId }) => (appid ? `games:steam:${appid}` : igdbId ? `games:igdb:${igdbId}` : null)
const mediaKey = (list, { tmdbId }) => `${list}:tmdb:${tmdbId}`

// Yaw and pitch in radians. Start the model at the angle of the selected photo.
const photoViews = (folder, views) => views.map(([id, label, yaw, pitch]) => ({
  id, label, base: `/room/${folder}/${folder}-${id}`, pose: { yaw, pitch },
}))

const HELMET_VIEWS = photoViews('helmet', [
  ['front', 'Front', 0, 0],
  ['front-turned', 'Front, turned slightly', -.3, .04],
  ['left-three-quarter', 'Left three-quarter', -.76, .11],
  ['left', 'Left side', -Math.PI / 2, 0],
  ['back-three-quarter', 'Back three-quarter', -2.42, .49],
  ['right-three-quarter', 'Right three-quarter', .76, .4],
])

export const OBJECTS = [
  // 01 Desk
  {
    id: 'notchrouter',
    wall: 'desk',
    title: 'NotchRouter demo',
    kicker: 'On the left monitor',
    line: 'I built NotchRouter so I could see when a coding agent needs me, even when its terminal is on another desktop.',
    facts: [
      { k: 'Built with', v: 'Swift 6, AppKit, SwiftUI' },
      { k: 'Runs on', v: 'macOS 14 or later' },
    ],
    stage: { type: 'clip', src: '/room/clips/notchrouter-loop.mp4', poster: '/room/clips/notchrouter-poster.webp', label: 'NotchRouter’s panel opening over the notch' },
    link: { page: 'projects', slug: 'notchrouter', label: 'Read the case study' },
  },
  {
    id: 'pc',
    wall: 'desk',
    title: 'The PC',
    kicker: 'Under the desk',
    line: 'I built it in 2021, when crypto made GPUs scarce. Now AI makes every component expensive.',
    facts: [
      { k: 'CPU', v: 'AMD Ryzen 5 5600X' },
      { k: 'GPU', v: 'NVIDIA RTX 3060' },
      { k: 'Memory', v: '32 GB DDR4' },
      { k: 'Storage', v: '2 TB Samsung NVMe' },
      { k: 'Power', v: '650 W' },
    ],
    stage: { type: 'pc', label: 'The PC, with a button to pull its parts apart' },
    // Its games, listed on the card like a console's (but it's no console: no `platform`,
    // so it doesn't count for the console secret or switch the TV on).
    games: { platforms: ['steam', 'pc'], label: 'Favourites I play on it' },
  },
  {
    id: 'keyboard',
    wall: 'desk',
    title: 'Razer Huntsman',
    kicker: 'On the desk',
    line: 'Optical switches, and the RGB is just on auto.',
    facts: [{ k: 'Lighting', v: 'Auto RGB' }],
    stage: MODEL('huntsman.glb', { glow: 'rgb', label: 'A keyboard with cycling RGB lighting' }),
  },
  {
    id: 'controller',
    wall: 'desk',
    title: 'PS5 controller',
    kicker: 'Next to the keyboard',
    line: 'It’s a PS5 controller, but it’s paired to the PC.',
    stage: MODEL('dualsense.glb', { label: 'A white and black game controller' }),
  },

  {
    id: 'headset',
    wall: 'desk',
    title: 'Audeze Maxwell headset',
    kicker: 'Under the desk',
    line: 'The soft strap sits just below the steel headband. Turn the headset to see how the mic curves around the left earcup.',
    facts: [
      { k: 'Drivers', v: '90 mm planar magnetic' },
      { k: 'Wireless', v: 'Bluetooth 5.3' },
      { k: 'Battery life', v: 'Rated for 80+ hours' },
    ],
    stage: { type: 'headset', label: 'A charcoal wireless headset with a suspension strap and a curved boom mic' },
  },

  // 02 Shelf
  {
    id: 'minion-duo',
    wall: 'shelf',
    title: 'Minion duo',
    kicker: 'Top shelf · keepsakes',
    line: 'One has a shiny red lens. The other looks like he’s had enough for today.',
    stage: {
      type: 'plush', scene: 'minion-duo', thumbnail: '/room/minion-duo.webp',
      label: 'An orange plush with a red lens beside a yellow Minion with one half-closed eye',
      pose: { yaw: 0, pitch: .055 },
    },
  },
  {
    id: 'minions',
    wall: 'shelf',
    title: 'Minion trio',
    kicker: 'Top shelf · keepsakes',
    line: 'I love Minions. These three have a spot together on my shelf.',
    stage: { type: 'plush', thumbnail: '/room/minions.png', label: 'My two Minion plushies and a little flower Minion' },
  },
  {
    id: 'helmet',
    wall: 'shelf',
    title: 'Halo helmet',
    kicker: 'Top shelf · a gift',
    line: 'This helmet reminds me of all the nights I stayed up playing through the Halo campaign, sharing a couch and a screen with friends and family.',
    stage: {
      type: 'photos',
      views: HELMET_VIEWS,
      label: 'My Halo helmet',
      credit: 'own',
      model: MODEL('halo-helmet.glb', { label: 'Olive green Halo helmet with a reflective gold visor' }),
    },
  },
  {
    id: 'cap',
    wall: 'shelf',
    title: 'Seahawks cap',
    kicker: 'On the shelf',
    // Gets a game-day status from withGameDay below.
    team: 'SEA',
    line: 'I was a kid in my second year as a Seahawks fan when they won the Super Bowl. A year later, they came up one yard short. After a break, I came back for another Super Bowl run. I’m hopeful about what’s next.',
    stage: {
      type: 'photos',
      label: 'My Seahawks cap',
      credit: 'own',
      views: photoViews('cap', [
        ['front', 'Front', .42, .34],
        ['straight', 'Straight on', 0, .42],
        ['right', 'Turned to the right', -.5, .34],
      ]),
      model: MODEL('seattle-cap.glb', { label: 'Seahawks cap with a hand patch and a checked green brim' }),
    },
  },
  // The trilogy's TMDB posters ship locally so the 3D shelf can draw them even
  // when the browser can't reach the image CDN.
  ...[
    { id: 'batman-begins', title: 'Batman Begins' },
    { id: 'dark-knight', title: 'The Dark Knight', line: 'The best sequel. The Joker was amazing, and it gave us Two-Face.' },
    { id: 'dark-knight-rises', title: 'The Dark Knight Rises' },
  ].map(({ id, title, line }) => {
    const movie = interests.movies.find((entry) => entry.title === title)
    return {
      id,
      wall: 'shelf',
      title,
      kicker: 'Favorite movies · The Dark Knight trilogy',
      line,
      trilogy: true,
      source: mediaKey('movies', movie),
      facts: [{ k: 'Year', v: String(movie.year) }],
      stage: { type: 'poster', src: `/room/movies/${id}.jpg`, credit: 'tmdb' },
    }
  }),
  {
    id: 'smg2',
    wall: 'shelf',
    title: 'Super Mario Galaxy 2',
    kicker: 'Favorite games · Wii',
    line: 'Such a diverse platformer. I remember using the big Koopa Troopa to farm unlimited lives.',
    facts: [{ k: 'Played on', v: 'Wii' }],
    oneUp: true,
    source: 'games:igdb:1078',
    stage: { type: 'poster', src: igdbCover('co21tl'), credit: 'igdb' },
  },
  ...[
    { id: 'p5r', title: 'Persona 5 Royal' },
    { id: 'bg3', title: 'Baldur’s Gate 3', match: 'Baldur\'s Gate 3' },
    { id: 'elden-ring', title: 'Elden Ring', match: 'ELDEN RING' },
    { id: 'tft', title: 'Teamfight Tactics' },
  ].map(({ id, title, match = title }) => {
    const game = interests.games.find((entry) => entry.title === match)
    return {
      id,
      wall: 'shelf',
      title,
      kicker: 'Favorite games',
      source: gameKey(game),
      facts: [{ k: 'Played on', v: game.appid ? 'PC, on Steam' : 'PC' }],
      stage: game.appid
        ? { type: 'poster', src: steamPoster(game.appid), fallbackSrc: steamHeader(game.appid), credit: 'steam-art' }
        : { type: 'poster', src: igdbCover(game.cover), credit: 'igdb' },
    }
  }),
  // Books on the top shelf (BOOKS, above). The one being read gets its kicker and
  // progress when its card renders (withCurrentRead, below), since that can change live.
  ...BOOKS.map(({ id, title, by, edition, cover, line, spine, link }) => ({
    id,
    wall: 'shelf',
    title,
    line,
    kicker: 'Bookshelf',
    book: true,
    link,
    spine,
    facts: [
      { k: 'By', v: by },
      ...(edition ? [{ k: 'Edition', v: edition }] : []),
    ],
    stage: { type: 'poster', src: `/room/books/${cover}.webp`, credit: 'book' },
  })),

  // The TV. `platform` matches src/data/interests.json, so each console lists its games.
  {
    id: 'xbox360',
    wall: 'screen',
    title: 'Xbox 360',
    kicker: 'Console cabinet',
    platform: 'xbox',
    line: 'So many great memories playing couch co-op with my uncles growing up.',
    stage: MODEL('xbox360.glb', { glow: 'ring', label: 'A white console with a controller' }),
  },
  {
    id: 'ps4',
    wall: 'screen',
    title: 'PS4',
    kicker: 'Console cabinet',
    platform: 'ps4',
    line: 'My first Sony console, after the Wii and Wii U. So reliable, until it sounded like a jet engine.',
    stage: MODEL('ps4.glb', { glow: 'bar', label: 'A black console' }),
  },
  {
    id: 'ps5',
    wall: 'screen',
    title: 'PS5',
    kicker: 'Console cabinet',
    platform: 'ps5',
    line: 'A good console with good exclusives, but I mainly play on my PC.',
    stage: MODEL('ps5.glb', { label: 'A tall white and black console' }),
  },
  {
    id: 'switch',
    wall: 'screen',
    title: 'Switch',
    kicker: 'Console cabinet',
    platform: 'switch',
    line: 'The best console to play with family and friends: portable, and the games are made for co-op.',
    stage: MODEL('switch.glb', { label: 'A handheld console with teal and coral controllers' }),
  },
  {
    id: 'wii',
    wall: 'screen',
    title: 'Wii',
    kicker: 'Console cabinet',
    platform: 'wii',
    line: 'My first console. The motion controls were amazing growing up, and it had so many classics.',
    stage: MODEL('wii.glb', { label: 'A slim white console on its stand' }),
  },
  {
    id: 'wiiu',
    wall: 'screen',
    title: 'Wii U',
    kicker: 'Console cabinet',
    platform: 'wiiu',
    line: 'It didn’t sell well, but it had so many classics: Splatoon, Xenoblade Chronicles X, Mario Kart 8, Smash Bros.',
    stage: MODEL('wiiu-gamepad.glb', { label: 'A tablet-style controller' }),
  },
  {
    id: 'ds',
    wall: 'screen',
    title: 'DS',
    kicker: 'Console cabinet',
    platform: 'ds',
    line: 'My first handheld, even before the Wii. So many playthroughs of Pokémon Diamond.',
    stage: MODEL('ds-lite.glb', { glow: 'screens', label: 'A black folding handheld' }),
  },
]

export const objectById = (id) => OBJECTS.find((object) => object.id === id) ?? null

// A book's card while it's the current read (`read` from useCurrentRead): a "Currently
// reading" kicker and the same percentage as the featured book on the Shelf.
export function withCurrentRead(object, read) {
  if (!object?.book || !read || read.id !== object.id) return object
  return { ...object, kicker: 'Currently reading', progress: read.progress }
}

// The team's object (the cap) on its game day (`game` from useGameDay): a "Game day" or
// "Game on" kicker and who they're playing. Anything else, or a finished game, is unchanged.
export function withGameDay(object, game) {
  if (!object?.team || !game || game.team !== object.team || game.status === 'complete') return object
  return {
    ...object,
    kicker: game.status === 'in_game' ? 'Game on' : 'Game day',
    facts: [...(object.facts ?? []), { k: 'Today', v: `${game.home ? 'vs' : 'at'} the ${teamName(game.opponent)}${game.status === 'in_game' ? ', on now' : ''}` }],
  }
}

export const objectsOnWall = (wall) => OBJECTS.filter((object) => object.wall === wall)

export const MEDIA_SECTIONS = [
  { id: 'movies', label: 'Movies' },
  { id: 'shows', label: 'TV shows' },
  { id: 'anime', label: 'Anime' },
].filter(({ id }) => interests[id].length > 0)

export const SHELF_GROUPS = [
  { id: 'books', label: 'Books', matches: item => item.book },
  { id: 'games', label: 'Games', title: 'My favorite games', matches: item => item.source?.startsWith('games:') },
  { id: 'movies', label: 'Movies', title: 'My favorite movies', matches: item => item.source?.startsWith('movies:') },
  { id: 'keepsakes', label: 'Keepsakes', matches: item => !item.book && !item.source },
]

// Links on the window wall and in the quick view.
export const CONTACT_LINKS = [
  { label: 'GitHub', href: 'https://github.com/AzaanKH' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/azaan-khalfe-43b90b221/' },
  { label: 'Résumé (PDF)', href: '/Azaan_Resume.pdf' },
]

// ---------------------------------------------------------------------------------
// Cards for everything in interests.json, so every poster on /room opens one. An entry
// that is also on the shelf gets that object's card (its line, its secrets), with the
// entry's rating, hours, and outbound link added, so it reads the same wherever it's
// clicked. `href` is the outbound link the card offers (TMDB, Steam, or IGDB).

const shelfObject = (key) => (key ? OBJECTS.find((object) => object.source === key) : null)

// A featured object and its appearance in a full collection open the same card.
export function roomCard(id) {
  const item = objectById(id)
  if (!item?.source) return item
  if (item.source.startsWith('games:')) {
    const game = interests.games.find(entry => gameKey(entry) === item.source)
    return game ? gameObject(game) : item
  }
  const movie = interests.movies.find(entry => mediaKey('movies', entry) === item.source)
  return movie ? mediaObject('movies', movie) : item
}

const ratingFacts = ({ rating }) => (rating != null ? [{ k: 'My rating', v: `${rating} / 5` }] : [])

// Keeps the first fact with each label.
const mergeFacts = (...lists) => {
  const seen = new Set()
  return lists.flat().filter(({ k }) => !seen.has(k) && seen.add(k))
}

const onShelf = (object, entry, href, facts = []) => ({
  ...object,
  line: object.line ?? (entry.review || null),
  facts: mergeFacts(object.facts ?? [], ratingFacts(entry), facts),
  href,
})

const MEDIA_LISTS = {
  movies: { kicker: 'Movie', tmdbType: 'movie' },
  shows: { kicker: 'Show', tmdbType: 'tv' },
  anime: { kicker: 'Anime', tmdbType: 'tv' },
}

// A movie, show, or anime from interests.json (`list` is its key there).
export function mediaObject(list, entry) {
  const { kicker, tmdbType } = MEDIA_LISTS[list]
  const href = { url: `https://www.themoviedb.org/${tmdbType}/${entry.tmdbId}`, label: 'View on TMDB' }
  const shelf = shelfObject(mediaKey(list, entry))
  if (shelf) return onShelf(shelf, entry, href)
  return {
    id: `${list}-${entry.tmdbId}`,
    wall: 'screen',
    title: entry.title,
    kicker,
    line: entry.review || null,
    facts: [...(entry.year ? [{ k: 'Year', v: String(entry.year) }] : []), ...ratingFacts(entry)],
    stage: { type: 'poster', src: tmdbPoster(entry.poster), credit: 'tmdb' },
    href,
  }
}

// A game: an interests.json entry (a favourite, or a console's game), or one Steam says I
// played (`title`, `appid`, the minutes, and `art` from the proxy). A Steam game I've listed picks up my rating
// and review from the file.
export function gameObject(game) {
  const listed = game.appid ? interests.games.find((entry) => entry.appid === game.appid) : null
  const { title, platform, cover, appid, url, minutes2w, art } = game
  const review = game.review ?? listed?.review
  const rating = game.rating ?? listed?.rating
  const minutesTotal = game.minutesTotal ?? (game.hours ? game.hours * 60 : null)
  const hours = []
  if (minutes2w) hours.push({ k: 'Last two weeks', v: formatHours(minutes2w) })
  if (minutesTotal) hours.push({ k: 'All time', v: formatHours(minutesTotal) })
  const href = appid ? { url: steamStoreUrl(appid), label: 'Steam store' } : url ? { url, label: 'View on IGDB' } : null

  const shelf = shelfObject(gameKey(game))
  if (shelf) return onShelf(shelf, { review, rating }, href, hours)

  const recent = Boolean(minutes2w)
  return {
    id: `game-${appid ?? title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    wall: 'screen',
    title,
    kicker: recent ? 'Played recently · Steam' : `Game · ${PLATFORM_LABELS[platform] ?? 'shelf'}`,
    line: review || null,
    facts: mergeFacts(platform ? [{ k: 'Played on', v: PLATFORM_LABELS[platform] ?? platform }] : [], hours, ratingFacts({ rating })),
    stage: appid
      ? { type: 'poster', ...steamArt(appid, art), credit: minutes2w || game.minutesTotal ? 'steam' : 'steam-art' }
      : { type: 'poster', src: igdbCover(cover), credit: 'igdb' },
    href,
  }
}

// The six secrets. `hint` shows (blurred) in the secrets list until it's found.
export const SECRETS = [
  { id: 'console', name: 'Player two', hint: 'Switch on a console.' },
  { id: 'window', name: 'Holiday lights', hint: 'Look out the window, then look again.' },
  { id: 'spin', name: 'Full turn', hint: 'Spin something all the way around.' },
  { id: 'trilogy', name: 'The whole trilogy', hint: 'Watch all three, start to finish.' },
  { id: 'one-up', name: 'Extra life', hint: 'Farm lives the way I used to.' },
  { id: 'code', name: 'Cheat code', hint: 'Up, up, down, down… (swipes work too)' },
]
