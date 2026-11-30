// Everything in the room (/room): its four walls and every object you can click. Plain
// data (no JSX), like projects.js, so the prerender can render it without a browser.
//
// Lines in `line` are Azaan's own words, lightly edited. `facts` are short key/value rows
// on the card. `stage` is what the card shows next to the text:
//   model  a .glb in public/room/models (see credits.json for each one's author/licence)
//   pc     the PC, built in code (components/room/stages/pcScene.js)
//   photos Azaan's own photos in public/room/helmet
//   clip   a looping screen recording
//   poster a movie/game poster from TMDB or IGDB (same sources as /interests), or a
//          book cover in public/room/books
// Books and the newer shelf posters have no `line` yet (Azaan's words to come).
// Console and object art in the room is drawn as generic shapes, never brand replicas.

import { formatHours, igdbCover, PLATFORM_LABELS, steamHeader, steamPoster, tmdbPoster } from '../lib/posters'
import interests from './interests.json'

export const WALLS = [
  { id: 'desk', num: '01', name: 'Desk', title: 'The desk', blurb: 'Where things get built: the PC, the projects on the monitor, and the keyboard.' },
  { id: 'shelf', num: '02', name: 'Shelf', title: 'The shelf', blurb: 'Keepsakes, the books I learn from, the Dark Knight trilogy, and my favourite games.' },
  { id: 'screen', num: '03', name: 'Screen', title: 'TV and consoles', blurb: 'Every console I have owned, and what is on right now.' },
  { id: 'window', num: '04', name: 'Window', title: 'Out the window', blurb: 'Seattle from Kerry Park, the weather, and how to reach me.' },
]

const MODEL = (file, extra = {}) => ({ type: 'model', src: `/room/models/${file}`, file, ...extra })

const HELMET_VIEWS = [
  ['front', 'Front'],
  ['front-turned', 'Front, turned slightly'],
  ['left-three-quarter', 'Left three-quarter'],
  ['left', 'Left side'],
  ['back-three-quarter', 'Back three-quarter'],
  ['right-three-quarter', 'Right three-quarter'],
].map(([id, label]) => ({ id, label, base: `/room/helmet/helmet-${id}` }))

export const OBJECTS = [
  // 01 Desk
  {
    id: 'notchrouter',
    wall: 'desk',
    title: 'NotchRouter',
    kicker: 'On the monitor',
    line: 'My Mac’s notch shows what my coding agents are doing, controls my music, and catches notifications, so I never miss anything and stay in the flow.',
    facts: [
      { k: 'Built with', v: 'Swift 6, AppKit, SwiftUI' },
      { k: 'Tests', v: '155 Swift tests' },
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

  // 02 Shelf
  {
    id: 'helmet',
    wall: 'shelf',
    title: 'Halo helmet',
    kicker: 'Top shelf · a gift',
    line: 'Endless nights staying up playing the Halo campaign, and couch co-op with friends and family.',
    facts: [{ k: 'How I got it', v: 'A gift' }],
    stage: { type: 'photos', views: HELMET_VIEWS, label: 'My helmet on its stand', credit: 'own' },
  },
  {
    id: 'cap',
    wall: 'shelf',
    title: 'Seahawks cap',
    kicker: 'Hanging on the shelf',
    line: 'As a kid I watched the Seahawks go all the way in my second year as a fan, then come a yard short of going back to back the next. I took a break, came back last year for the run all the way to the Super Bowl, and I’m hopeful for the team.',
    // Azaan's own photos of the cap (logo and all), with the plain 3D cap one tap away.
    stage: {
      type: 'photos',
      label: 'My Seahawks cap',
      credit: 'own',
      views: [
        ['front', 'Front'],
        ['straight', 'Straight on'],
        ['right', 'Turned to the right'],
      ].map(([id, label]) => ({ id, label, base: `/room/cap/cap-${id}` })),
      model: MODEL('cap.glb', { label: 'A black cap with a neon green brim' }),
    },
  },
  // The bottom shelf: the Dark Knight trilogy, then favourite games. Posters and covers
  // come from the same entries as /interests. Only lines Azaan has written are filled in.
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
      kicker: 'Movie shelf · the trilogy',
      line,
      trilogy: true,
      facts: [{ k: 'Year', v: String(movie.year) }],
      stage: { type: 'poster', src: tmdbPoster(movie.poster), credit: 'tmdb' },
    }
  }),
  {
    id: 'smg2',
    wall: 'shelf',
    title: 'Super Mario Galaxy 2',
    kicker: 'Game shelf · Wii',
    line: 'Such a diverse platformer. I remember using the big Koopa Troopa to farm unlimited lives.',
    facts: [{ k: 'Played on', v: 'Wii' }],
    oneUp: true,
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
      kicker: 'Game shelf · a favourite',
      facts: [{ k: 'Played on', v: game.appid ? 'PC, on Steam' : 'PC' }],
      stage: game.appid
        ? { type: 'poster', src: steamPoster(game.appid), fallbackSrc: steamHeader(game.appid), credit: 'steam-art' }
        : { type: 'poster', src: igdbCover(game.cover), credit: 'igdb' },
    }
  }),
  // Books on the top shelf. `spine` is how the shelf draws each one.
  ...[
    { id: 'sdi-1', title: 'System Design Interview, Vol. 1', by: 'Alex Xu', edition: '2nd edition', cover: 'system-design-interview-1', spine: { label: 'System Design Interview', bg: '#2f3466', fg: '#f4f1e8' } },
    { id: 'sdi-2', title: 'System Design Interview, Vol. 2', by: 'Alex Xu and Sahn Lam', cover: 'system-design-interview-2', spine: { label: 'System Design Interview 2', bg: '#1f9e76', fg: '#f4f1e8' } },
    { id: 'coding-patterns', title: 'Coding Interview Patterns', by: 'Alex Xu and Shaun Gunawardane', cover: 'coding-interview-patterns', spine: { label: 'Coding Interview Patterns', bg: '#f0712d', fg: '#2a1a10' } },
    { id: 'ddia', title: 'Designing Data-Intensive Applications', by: 'Martin Kleppmann and Chris Riccomini', edition: '2nd edition', cover: 'ddia-2', spine: { label: 'Designing Data-Intensive Apps', bg: '#efede6', fg: '#a3242b' } },
    { id: 'k8s-book', title: 'The Kubernetes Book', by: 'Nigel Poulton and Pushkar Joglekar', edition: '2025 edition', cover: 'kubernetes-book-2025', spine: { label: 'The Kubernetes Book', bg: '#163b5f', fg: '#f4f1e8' } },
  ].map(({ id, title, by, edition, cover, spine }) => ({
    id,
    wall: 'shelf',
    title,
    kicker: 'Bookshelf',
    book: true,
    spine,
    facts: [{ k: 'By', v: by }, ...(edition ? [{ k: 'Edition', v: edition }] : [])],
    stage: { type: 'poster', src: `/room/books/${cover}.webp`, credit: 'book' },
  })),

  // 03 Screen. `platform` matches src/data/interests.json, so each console lists its games.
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
export const objectsOnWall = (wall) => OBJECTS.filter((object) => object.wall === wall)

// Links on the window wall and in the quick view.
export const CONTACT_LINKS = [
  { label: 'GitHub', href: 'https://github.com/AzaanKH' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/azaan-khalfe-43b90b221/' },
  { label: 'Résumé (PDF)', href: '/Azaan_Resume.pdf' },
]

// A card for one game: a favourite from interests.json (on a console's card), or one
// Steam says I played recently (on the TV). Same shape as the objects above.
export function gameObject({ title, platform, cover, appid, review, minutes2w, minutesTotal }) {
  const facts = []
  if (platform) facts.push({ k: 'Played on', v: PLATFORM_LABELS[platform] ?? platform })
  if (minutes2w) facts.push({ k: 'Last two weeks', v: formatHours(minutes2w) })
  if (minutesTotal) facts.push({ k: 'All time', v: formatHours(minutesTotal) })
  const recent = Boolean(minutes2w)
  return {
    id: `game-${appid ?? title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    wall: 'screen',
    title,
    kicker: recent ? 'Played recently · Steam' : `Game · ${PLATFORM_LABELS[platform] ?? 'shelf'}`,
    line: review || null,
    facts,
    stage: appid
      ? { type: 'poster', src: steamPoster(appid), fallbackSrc: steamHeader(appid), credit: 'steam' }
      : { type: 'poster', src: igdbCover(cover), credit: 'igdb' },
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
