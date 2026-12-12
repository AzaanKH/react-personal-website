import { ArrowRight } from 'lucide-react'
import RoomProjects from './RoomProjects'
import Kicker from '../Kicker'
import RouteLink from '../RouteLink'
import { CONTACT_LINKS, objectsOnWall, withCurrentRead, withGameDay } from '../../data/room'
import useCurrentRead from '../../lib/currentRead'
import useGameDay from '../../lib/gameDay'
import { SeattleWindow } from './LiveBits'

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
    <>
      <RoomProjects onNavigate={onNavigate} />
      <div className="room-strip-foot">
        <RouteLink to="projects" onNavigate={onNavigate} className="room-cta">
          See all projects
          <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
        </RouteLink>
      </div>
    </>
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
