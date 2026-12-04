import { useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import RouteLink from '../RouteLink'
import { CONTACT_LINKS, gameObject, objectById, OBJECTS, WALLS } from '../../data/room'
import interests from '../../data/interests.json'
import { findSecret } from '../../lib/roomSecrets'
import { projects } from '../../data/projects'
import { Cover, GameShelf, RecentlyPlayed, ScoreBug, SeattleWindow } from './LiveBits'
import useWeather from '../../hooks/useWeather'
import { useSeattleClock } from '../../lib/seattleTime'
import { sunPhase } from '../../lib/sun'
import useGameDay from '../../lib/gameDay'

// Walking around inside: four 1600x700 walls in CSS 3D, turned by dragging, by the
// buttons under the view, or by tabbing (focusing something on a wall turns to it).
// Every object on a wall is a real button that opens its card. The shapes are generic
// drawings; the photos are Azaan's own.

const WALL_TRANSFORMS = [
  'translateZ(-800px)',
  'rotateY(-90deg) translateZ(-800px)',
  'rotateY(180deg) translateZ(-800px)',
  'rotateY(90deg) translateZ(-800px)',
]

function Thing({ id, onOpen, className, style, children }) {
  const object = objectById(id)
  return (
    <button type="button" className={`room-thing ${className}`} style={style} data-object={id} onClick={() => onOpen(id)} aria-label={object.title}>
      {children}
      <span className="room-thing-tip" aria-hidden="true">{object.title}</span>
    </button>
  )
}

// Generic console silhouettes for the cabinet (sizes in px).
const CONSOLES = [
  { id: 'xbox360', short: '360', w: 92, h: 30, bg: '#e9e6e0', accent: '#7ee0a1', aw: 8, ah: 8, round: 6 },
  { id: 'ps4', short: 'PS4', w: 96, h: 22, bg: '#17191f', accent: '#4a8fd6', aw: 70, ah: 2, round: 3 },
  { id: 'ps5', short: 'PS5', w: 30, h: 70, bg: '#e9e6e0', accent: '#17191f', aw: 8, ah: 70, round: 10 },
  { id: 'switch', short: 'Switch', w: 86, h: 36, bg: '#262932', accent: '#4a8fa3', aw: 12, ah: 36, round: 8 },
  { id: 'wii', short: 'Wii', w: 18, h: 60, bg: '#e9e6e0', accent: '#7fb2ff', aw: 8, ah: 3, round: 4 },
  { id: 'wiiu', short: 'Wii U', w: 70, h: 42, bg: '#17191f', accent: '#262932', aw: 46, ah: 28, round: 12 },
  { id: 'ds', short: 'DS', w: 52, h: 36, bg: '#17191f', accent: '#7fb2ff', aw: 34, ah: 22, round: 6 },
]

function DeskWall({ wall, onOpen, onNavigate }) {
  return (
    <>
      <div className="room-wall-copy" style={{ left: 60, top: 56, width: 250 }}>
        <p className="room-wall-kick">{wall.num} ── The desk</p>
        <p className="room-wall-paint">Five builds. Pick one.</p>
      </div>
      <div className="room-cork" style={{ left: 340, top: 36, width: 1200, height: 220 }}>
        {projects.map((project, i) => (
          <RouteLink
            key={project.slug}
            to="projects"
            slug={project.slug}
            onNavigate={onNavigate}
            className="room-pin-card"
            style={{ transform: `rotate(${[-1.5, 1, -0.5, 1.5, -1][i % 5]}deg)` }}
          >
            <span className="room-pin" aria-hidden="true" />
            <span className="room-label">{project.eyebrow}</span>
            <span className="room-pin-title">{project.name}</span>
            <span className="room-pin-stat">{project.metrics?.[project.metrics.length - 1]?.value} {project.metrics?.[project.metrics.length - 1]?.label}</span>
          </RouteLink>
        ))}
      </div>
      <Thing id="notchrouter" onOpen={onOpen} className="room-monitor" style={{ left: 520, top: 290, width: 560, height: 220 }}>
        <span className="room-monitor-screen">
          <img src="/room/clips/notchrouter-poster.webp" alt="" loading="lazy" draggable="false" />
        </span>
      </Thing>
      <div className="room-desk" aria-hidden="true" style={{ left: 300, top: 530, width: 1000 }} />
      <Thing id="keyboard" onOpen={onOpen} className="room-keyboard" style={{ left: 600, top: 500, width: 300, height: 30 }} />
      <Thing id="controller" onOpen={onOpen} className="room-controller" style={{ left: 940, top: 498, width: 90, height: 34 }} />
      <Thing id="pc" onOpen={onOpen} className="room-tower" style={{ left: 1340, top: 330, width: 150, height: 330 }}>
        <span className="room-tower-glass" />
        <span className="room-tower-led" />
      </Thing>
    </>
  )
}

// The bottom shelf, left to right: the trilogy, then the games.
const SHELF_COVERS = ['batman-begins', 'dark-knight', 'dark-knight-rises', 'smg2', 'p5r', 'bg3', 'elden-ring', 'tft']

// The books stand on the top shelf as spines, a little uneven like real ones.
const BOOKS = OBJECTS.filter((object) => object.book).map((book, i) => ({ ...book, w: [46, 50, 44, 58, 48][i % 5], h: [212, 222, 204, 236, 216][i % 5] }))

function ShelfWall({ wall, onOpen }) {
  // The cap glows green on a Seahawks game day, and pulses while the game is on.
  const game = useGameDay()
  const capState = game?.team === objectById('cap').team && game.status !== 'complete'
    ? (game.status === 'in_game' ? 'is-game-on' : 'is-game-day')
    : ''
  return (
    <>
      <div className="room-wall-copy" style={{ left: 60, top: 56, width: 320 }}>
        <p className="room-wall-kick">{wall.num} ── The shelf</p>
        <p className="room-wall-paint">Keepsakes</p>
        <p className="room-wall-text">Things I keep coming back to, and one I was given.</p>
      </div>
      <div className="room-shelf" style={{ left: 420, top: 36, width: 1080, height: 640 }}>
        <div className="room-shelf-row" style={{ height: 300 }}>
          <Thing id="helmet" onOpen={onOpen} className="room-helmet" style={{ width: 230, height: 280 }}>
            <img src="/room/helmet/helmet-front-640.webp" alt="" loading="lazy" draggable="false" />
          </Thing>
          <Thing id="cap" onOpen={onOpen} className={`room-cap ${capState}`} style={{ width: 230, height: 184 }}>
            <img src="/room/cap/cap-front-640.webp" alt="" loading="lazy" draggable="false" />
          </Thing>
          <div className="room-books">
            {BOOKS.map((book) => (
              <Thing key={book.id} id={book.id} onOpen={onOpen} className="room-book" style={{ background: book.spine.bg, color: book.spine.fg, height: book.h, width: book.w }}>
                <span className="room-book-label" aria-hidden="true">{book.spine.label}</span>
              </Thing>
            ))}
          </div>
        </div>
        <div className="room-shelf-row room-shelf-row--covers" style={{ height: 270 }}>
          {SHELF_COVERS.map((id) => (
            <Thing key={id} id={id} onOpen={onOpen} className={`room-cover ${id === 'smg2' ? 'room-cover--first-game' : ''}`} style={{ width: 108, height: 162 }}>
              <Cover src={objectById(id).stage.src} fallbackSrc={objectById(id).stage.fallbackSrc} />
            </Thing>
          ))}
        </div>
      </div>
    </>
  )
}

// The TV: recently played and the fantasy score, until a console is switched on. Then
// it shows that console's games popping up, and a button opens the console's card.
function TvScreen({ consoleId, onOpen, onPowerOff }) {
  if (!consoleId) {
    return (
      <div className="room-tv-screen">
        <RecentlyPlayed onOpen={onOpen} limit={3} />
        <ScoreBug />
      </div>
    )
  }
  const object = objectById(consoleId)
  const games = interests.games.filter((game) => game.platform === object.platform).map((game) => gameObject(game))
  // One row always fits the screen (about 800px across): covers shrink as the list grows.
  const coverWidth = Math.min(132, Math.floor((800 - (games.length - 1) * 12) / Math.max(games.length, 1)))
  return (
    <div className={`room-tv-screen room-tv-screen--console ${coverWidth < 110 ? 'room-tv-screen--many' : ''}`} style={{ '--tv-game-w': `${coverWidth}px` }} aria-live="polite">
      <div className="room-tv-head">
        <p className="room-label"><span className="room-live-dot" aria-hidden="true" /> {object.title} · {games.length} {games.length === 1 ? 'game' : 'games'}</p>
        <div className="room-tv-actions">
          <button type="button" className="room-chip room-chip--wide" onClick={() => onOpen(consoleId)}>About the {object.title}</button>
          <button type="button" className="room-chip room-chip--wide" onClick={onPowerOff}>Power off</button>
        </div>
      </div>
      {games.length > 0 ? (
        <GameShelf key={consoleId} games={games} onOpen={onOpen} label={`${object.title} games`} />
      ) : (
        <p className="room-now-meta">No games of mine listed for it yet.</p>
      )}
    </div>
  )
}

function ScreenWall({ wall, onOpen }) {
  const [consoleId, setConsoleId] = useState(null)
  const switchOn = (id) => {
    setConsoleId((current) => (current === id ? null : id))
    findSecret('console')
  }
  return (
    <>
      <div className="room-wall-copy" style={{ left: 60, top: 56, width: 300 }}>
        <p className="room-wall-kick">{wall.num} ── On the TV</p>
        <p className="room-wall-paint">Every console I’ve owned</p>
        <p className="room-wall-text">Switch one on to see its games.</p>
      </div>
      <div className="room-tv" style={{ left: 400, top: 44, width: 940, height: 470 }}>
        <TvScreen consoleId={consoleId} onOpen={onOpen} onPowerOff={() => setConsoleId(null)} />
      </div>
      <div className="room-cabinet" role="group" aria-label="Consoles" style={{ left: 392, top: 540, width: 956, height: 136 }}>
        {CONSOLES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`room-thing room-console ${consoleId === item.id ? 'is-on' : ''}`}
            data-object={item.id}
            aria-pressed={consoleId === item.id}
            onClick={() => switchOn(item.id)}
          >
            <span className="room-console-led" aria-hidden="true" />
            <span className="room-console-body" style={{ width: item.w, height: item.h, background: item.bg, borderRadius: item.round }}>
              <span style={{ width: item.aw, height: item.ah, background: item.accent }} />
            </span>
            <span className="room-console-label">{objectById(item.id).title}</span>
          </button>
        ))}
      </div>
    </>
  )
}

function WindowWall({ wall, onNavigate }) {
  return (
    <>
      <SeattleWindow className="room-window--wall" />
      <div className="room-wall-copy" style={{ left: 100, top: 490, width: 620 }}>
        <p className="room-wall-kick">{wall.num} ── Out the window</p>
        <p className="room-wall-paint">Hi, I’m Azaan.</p>
        <p className="room-wall-text">Software engineer in Bellevue, WA: developer tools, intelligent systems, and web apps.</p>
      </div>
      <div className="room-notes" style={{ left: 800, top: 40, width: 720, height: 400 }}>
        {[
          ['2024–25', 'Software Engineer Intern', 'Microsoft · Azure integrations'],
          ['2024', 'Teaching Assistant', 'University of Washington'],
          ['2024', 'B.S. Computer Science', 'University of Washington'],
          ['2027', 'Master of Computer Science', 'Arizona State University (expected)'],
        ].map(([when, what, where], i) => (
          <div key={what} className="room-note" style={{ transform: `rotate(${[-1.5, 1, 0.8, -1][i]}deg)` }}>
            <span className="room-note-when">{when}</span>
            <span className="room-note-what">{what}</span>
            <span className="room-note-where">{where}</span>
          </div>
        ))}
      </div>
      <div className="room-wall-links" style={{ left: 820, top: 480, width: 680 }}>
        <RouteLink to="about" onNavigate={onNavigate} className="room-chip room-chip--wide">About me</RouteLink>
        <RouteLink to="contact" onNavigate={onNavigate} className="room-chip room-chip--wide">Write to me</RouteLink>
        {CONTACT_LINKS.map((link) => (
          <a key={link.label} href={link.href} className="room-chip room-chip--wide" target="_blank" rel="noopener noreferrer">{link.label}</a>
        ))}
      </div>
    </>
  )
}

const WALL_VIEWS = { desk: DeskWall, shelf: ShelfWall, screen: ScreenWall, window: WindowWall }

// The ceiling lamp follows Seattle's sun: on after sunset (a warm glow on the walls), off
// in daylight. Until the weather answers, it stays as drawn (fixture lit, no glow).
function useLamp() {
  const now = useSeattleClock()
  const weather = useWeather()
  const phase = now ? sunPhase(weather, now.at) : null
  if (!phase) return null
  return phase.up ? 'off' : 'on'
}

export default function RoomInside({ onOpen, onNavigate, onLeave }) {
  const reducedMotion = useReducedMotion()
  const lamp = useLamp()
  const [yaw, setYaw] = useState(0)
  const [dragging, setDragging] = useState(false)
  const drag = useRef(null)
  const suppressClick = useRef(false)
  const index = ((Math.round(yaw / 90) % 4) + 4) % 4

  const goTo = (i) => setYaw((current) => current + ((((i * 90 - current) % 360) + 540) % 360) - 180)

  const onPointerDown = (event) => {
    if (event.button !== 0) return
    drag.current = { x: event.clientX, yaw, id: event.pointerId, el: event.currentTarget, moved: false }
  }
  const onPointerMove = (event) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const dx = event.clientX - d.x
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true
      d.el.setPointerCapture?.(d.id)
      setDragging(true)
    }
    if (d.moved) setYaw(d.yaw - dx * 0.3)
  }
  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    if (d?.moved) {
      suppressClick.current = true
      setTimeout(() => { suppressClick.current = false }, 0)
      setDragging(false)
      setYaw((current) => Math.round(current / 90) * 90)
    }
  }

  return (
    <div className={`room-inside ${lamp ? `room-inside--lamp-${lamp}` : ''}`}>
      <div
        className={`room-view ${dragging ? 'is-grabbing' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        // The view is overflow: hidden, but focusing a far-off object (Tab, or focus handed
        // back after a card) can still scroll it and crop the wall; the camera does the
        // turning, so undo any scroll.
        onScroll={(event) => {
          event.currentTarget.scrollLeft = 0
          event.currentTarget.scrollTop = 0
        }}
        onClickCapture={(event) => {
          if (suppressClick.current) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}
      >
        <div className={`room-cam ${dragging || reducedMotion ? 'no-anim' : ''}`} style={{ transform: `translateZ(600px) rotateY(${yaw}deg)` }}>
          <div className="room-floor" aria-hidden="true" />
          <div className="room-ceiling" aria-hidden="true" />
          {WALLS.map((wall, i) => {
            const WallView = WALL_VIEWS[wall.id]
            return (
              <section
                key={wall.id}
                className={`room-wall room-wall--${wall.id}`}
                aria-label={wall.title}
                style={{ transform: WALL_TRANSFORMS[i] }}
                onFocus={() => i !== index && goTo(i)}
              >
                <WallView wall={wall} onOpen={onOpen} onNavigate={onNavigate} />
                <div className="room-skirt" aria-hidden="true" />
              </section>
            )
          })}
        </div>
      </div>
      <nav className="room-inside-nav" aria-label="Walls">
        <button type="button" className="room-chip" aria-label="Turn left" onClick={() => setYaw(Math.round(yaw / 90) * 90 - 90)}>
          <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
        {WALLS.map((wall, i) => (
          <button key={wall.id} type="button" className={`room-chip room-chip--wide ${i === index ? 'is-on' : ''}`} aria-current={i === index ? 'true' : undefined} onClick={() => goTo(i)}>
            {wall.num} {wall.name}
          </button>
        ))}
        <button type="button" className="room-chip" aria-label="Turn right" onClick={() => setYaw(Math.round(yaw / 90) * 90 + 90)}>
          <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button type="button" className="room-chip room-chip--wide" onClick={onLeave}>Step out</button>
      </nav>
      <p className="room-inside-hint">Drag to look around · click anything on the walls</p>
    </div>
  )
}
