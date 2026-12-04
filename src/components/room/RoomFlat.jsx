import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import Kicker from '../Kicker'
import RouteLink from '../RouteLink'
import { CONTACT_LINKS, objectsOnWall, WALLS, withCurrentRead, withGameDay } from '../../data/room'
import useCurrentRead from '../../lib/currentRead'
import useGameDay from '../../lib/gameDay'
import { SeattleWindow } from './LiveBits'

// The flat room: /room's page for every screen size (and the prerender). A map of the
// four walls, then one section per wall holding what's on it. The 3D view (RoomInside)
// shows the same walls; everything in it is also here.



// Where each wall's marker sits on the drawing, as a % of its box.
const HOTSPOTS = { desk: ['70%', '44%'], shelf: ['40%', '34%'], screen: ['24%', '50%'], window: ['58%', '24%'] }

// The isometric room: a drawing, not a replica of anything. Purely decorative: the
// wall list beside it is the real navigation, and the markers repeat it for pointers.
function RoomDrawing() {
  return (
    <svg viewBox="0 0 800 580" className="room-iso" aria-hidden="true">
      <polygon points="400,250 140,400 140,180 400,30" fill="#232838" />
      <polygon points="400,250 660,400 660,180 400,30" fill="#2b3042" />
      <polygon points="400,250 660,400 400,550 140,400" fill="#3a2f2a" />
      <polygon points="383,370 504,440 383,510 261,440" fill="#6b3b33" />
      <polygon points="383,382 488,442 383,500 278,440" fill="none" stroke="#8a5448" strokeWidth="2" />
      {/* window */}
      <polygon points="435,180 504,220 504,130 435,90" fill="#f2a65a" />
      <polygon points="442,184 454,191 454,151 442,144" fill="#1b1e2a" />
      <polygon points="455,192 464,197 464,137 455,132" fill="#1b1e2a" />
      <polygon points="473,202 483,208 483,176 473,170" fill="#1b1e2a" />
      <polygon points="487,210 497,216 497,164 487,158" fill="#1b1e2a" />
      <polyline points="469,200 469,110" stroke="#2b3042" strokeWidth="3" />
      <polyline points="435,135 504,175" stroke="#2b3042" strokeWidth="3" />
      <polygon points="435,180 504,220 504,130 435,90" fill="none" stroke="#3a4056" strokeWidth="4" />
      {/* desk, monitor, keyboard */}
      <polygon points="530,255 625,310 573,340 478,285" fill="#8b6a4f" />
      <polygon points="478,355 573,410 573,340 478,285" fill="#6e523c" />
      <polygon points="625,380 573,410 573,340 625,310" fill="#5a4231" />
      <polygon points="553,226 605,256 598,260 546,230" fill="#2a2d36" />
      <polygon points="546,280 598,310 598,260 546,230" fill="#7fb2ff" />
      <polygon points="605,306 598,310 598,260 605,256" fill="#1c1f27" />
      <polyline points="552,248 580,264" stroke="#12141c" strokeWidth="2" />
      <polyline points="552,258 572,270" stroke="#12141c" strokeWidth="2" />
      <polyline points="552,268 586,288" stroke="#12141c" strokeWidth="2" />
      <polygon points="578,308 595,318 583,326 565,316" fill="#1b1e2a" />
      {/* tower under the desk */}
      <polygon points="604,346 622,356 622,392 604,382" fill="#1d2029" />
      <polygon points="586,356 604,346 604,382 586,392" fill="#262932" />
      <polyline points="608,352 608,384" stroke="#7ee0a1" strokeWidth="1.5" />
      {/* shelf */}
      <polygon points="348,100 377,117 282,172 253,155" fill="#7a5a43" />
      <polygon points="253,335 282,352 282,172 253,155" fill="#5f4634" />
      <polygon points="377,297 282,352 282,172 377,117" fill="#4e3a2b" />
      <polygon points="369,288 357,295 357,250 369,243" fill="#3f6e8c" />
      <polygon points="355,296 346,301 346,256 355,251" fill="#c98a3e" />
      <polygon points="345,302 331,310 331,265 345,257" fill="#8c3f3f" />
      <polygon points="369,228 362,232 362,187 369,183" fill="#d9c7a3" />
      <polygon points="360,233 343,243 343,198 360,188" fill="#4f7a5a" />
      <polygon points="339,245 329,251 329,206 339,200" fill="#3f6e8c" />
      <polygon points="366,168 340,183 340,150 352,140 366,148" fill="#5b6136" />
      <polygon points="362,162 346,171 346,158 362,149" fill="#f2a65a" />
      {/* TV and cabinet */}
      <polygon points="227,312 265,334 196,374 158,352" fill="#3a3f52" />
      <polygon points="158,390 196,412 196,374 158,352" fill="#2a2e3c" />
      <polygon points="265,372 196,412 196,374 265,334" fill="#323748" />
      <polygon points="225,235 232,239 173,273 166,269" fill="#2a2d36" />
      <polygon points="166,331 173,335 173,273 166,269" fill="#1c1f27" />
      <polygon points="232,301 173,335 173,273 232,239" fill="#9ad1c4" />
      {/* football on the rug */}
      <ellipse cx="383" cy="440" rx="22" ry="13" transform="rotate(-28 383 440)" fill="#8a4b2a" />
      <polyline points="374,444 392,435" stroke="#ece7df" strokeWidth="2" />
    </svg>
  )
}


// The map at the top of the page: the drawing, and the four walls as links that scroll
// to their sections (without touching the URL, see RoomPage's scrollToWall).
export function RoomMap({ onGo }) {
  const [hover, setHover] = useState(null)
  return (
    <div className="room-explore">
      <div className="room-explore-art">
        <RoomDrawing />
        {/* Pointer shortcuts for the list beside it, so they stay out of the Tab order
            and away from screen readers. */}
        {WALLS.map((wall) => {
          const [left, top] = HOTSPOTS[wall.id]
          return (
            <button
              key={wall.id}
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className={`room-hot ${hover === wall.id ? 'is-on' : ''}`}
              style={{ left, top }}
              onPointerEnter={() => setHover(wall.id)}
              onPointerLeave={() => setHover(null)}
              onClick={() => onGo(wall.id)}
            >
              <span className="room-hot-ring" />
              <span className="room-hot-dot">{wall.num}</span>
              <span className="room-hot-tip">{wall.title}</span>
            </button>
          )
        })}
      </div>
      <nav className="room-panel room-map-list" aria-label="Walls" data-tour="walls">
        <ul>
          {WALLS.map((wall) => (
            <li key={wall.id}>
              <a
                href={`#${wall.id}`}
                className={`room-map-link ${hover === wall.id ? 'is-on' : ''}`}
                onPointerEnter={() => setHover(wall.id)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(wall.id)}
                onBlur={() => setHover(null)}
                onClick={(event) => {
                  event.preventDefault()
                  onGo(wall.id)
                }}
              >
                <span className="room-map-num" aria-hidden="true">{wall.num}</span>
                <span className="room-map-text">
                  <span className="room-map-title">{wall.title}</span>
                  <span className="room-map-blurb">{wall.blurb}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

// One wall's section: numbered like the map, with its parts inside.
export function WallSection({ wall, children }) {
  const [lead, last] = wall.heading
  return (
    <section id={wall.id} aria-labelledby={`${wall.id}-wall`} className="room-wall-section scroll-mt-24">
      <Kicker number={wall.num} className="mb-4">{wall.kicker}</Kicker>
      <h2 id={`${wall.id}-wall`} className="display-heading mb-10" style={{ fontSize: 'var(--text-section-title)', color: 'var(--color-text)' }}>
        {lead} <em style={{ color: 'var(--color-accent)' }}>{last}</em>
      </h2>
      {children}
    </section>
  )
}

// A wall's objects as buttons, each opening its card. Objects with a `source` (the
// trilogy, the favourite games) are left out with `onlyOwn`: they're posters on the
// shelves below, which open the same card.
export function ObjectStrip({ wall, label, onlyOwn = false, onOpen, children }) {
  const read = useCurrentRead()
  const game = useGameDay()
  // Kickers follow the live state too: the book being read, the cap on game day.
  const objects = objectsOnWall(wall)
    .filter((object) => !onlyOwn || !object.source)
    .map((object) => withGameDay(withCurrentRead(object, read), game))
  return (
    <div className="room-panel room-strip">
      <p className="room-label room-label--accent">{label}</p>
      <ul className="room-objects">
        {objects.map((object) => (
          <li key={object.id}>
            <button type="button" className="room-object" data-object={object.id} aria-haspopup="dialog" onClick={() => onOpen(object.id)}>
              <span className="room-label">{object.kicker}</span>
              <span className="room-object-title">{object.title}</span>
            </button>
          </li>
        ))}
      </ul>
      {children}
    </div>
  )
}

export function DeskLinks({ onNavigate }) {
  return (
    <div className="room-strip-foot">
      <RouteLink to="projects" onNavigate={onNavigate} className="room-cta">
        See all projects
        <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
      </RouteLink>
    </div>
  )
}

export function WindowStrip({ onNavigate }) {
  return (
    <div className="room-panel room-strip room-strip--window">
      <SeattleWindow compact />
      <div className="room-window-side">
        <p className="room-label room-label--accent">Hi, I’m Azaan</p>
        <p className="room-panel-blurb">Software engineer in Bellevue, WA: developer tools, intelligent systems, and web apps. Click the window to look again.</p>
        <div className="room-contact">
          <RouteLink to="contact" onNavigate={onNavigate} className="room-cta">
            Write to me
            <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
          </RouteLink>
          <RouteLink to="about" onNavigate={onNavigate} className="room-chip room-chip--wide">About me</RouteLink>
          {CONTACT_LINKS.map((link) => (
            <a key={link.label} href={link.href} className="room-chip room-chip--wide" target="_blank" rel="noopener noreferrer">
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </div>
  )
}
