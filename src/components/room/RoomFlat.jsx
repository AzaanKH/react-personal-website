import { ArrowRight, ChevronRight } from 'lucide-react'
import RoomProjects from './RoomProjects'
import ErrorBoundary from '../ErrorBoundary'
import FantasySection from '../interests/FantasySection'
import MediaSection from '../interests/MediaSection'
import interests from '../../data/interests.json'
import RouteLink from '../RouteLink'
import { CONTACT_LINKS, objectsOnWall, withCurrentRead, withGameDay } from '../../data/room'
import useCurrentRead from '../../lib/currentRead'
import useGameDay from '../../lib/gameDay'
import { SeattleWindow } from './LiveBits'

export function WallSection({ wall, children }) {
  const [lead, last] = wall.heading
  return (
    <section id={wall.id} aria-labelledby={`${wall.id}-wall`} className="room-wall-section scroll-mt-24">
      <h2 id={`${wall.id}-wall`} className="display-heading mb-5 md:mb-8" style={{ fontSize: 'var(--text-section-title)', color: 'var(--color-text)' }}>
        {lead} <em style={{ color: 'var(--color-accent)' }}>{last}</em>
      </h2>
      {children}
    </section>
  )
}

// A wall's objects as buttons, each opening its card. Objects with a `source` (the
// trilogy, the favourite games) are left out with `onlyOwn`: they're posters on the
// shelves below, which open the same card.
export function ObjectStrip({ wall, label, onlyOwn = false, group, onOpen, children }) {
  const read = useCurrentRead()
  const game = useGameDay()
  // Kickers follow the live state too: the book being read, the cap on game day.
  const objects = objectsOnWall(wall)
    .filter((object) => (!onlyOwn || !object.source) && (!group?.matches || group.matches(object)))
    .map((object) => {
      const live = withGameDay(withCurrentRead(object, read), game)
      return { ...object, status: live.kicker !== object.kicker ? live.kicker : null }
    })
  return (
    <div className={group ? 'mobile-objects' : 'room-panel room-strip'} data-browse={group?.id}>
      <h3 className={group ? 'sr-only' : 'text-lg font-semibold'}>{label}</h3>
      <ul className="room-objects">
        {objects.map((object) => (
          <li key={object.id}>
            <button type="button" className="room-object" data-object={object.id} aria-haspopup="dialog" onClick={() => onOpen(object.id)}>
              {group && object.stage.type === 'poster' && (
                <img src={object.stage.src} alt="" onError={e => { e.currentTarget.hidden = true }} />
              )}
              {group && object.stage.type === 'photos' && (
                <img src={`${object.stage.views[0].base}-640.webp`} alt="" />
              )}
              <span className={group ? undefined : 'contents'}>
                {object.status && <span className="room-label">{object.status}</span>}
                <span className="room-object-title">{object.title}</span>
              </span>
              {group && <ChevronRight size={16} aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ul>
      {children}
    </div>
  )
}

export function DeskLinks({ onNavigate, active }) {
  return (
    <>
      <RoomProjects onNavigate={onNavigate} active={active} />
      <div className="room-strip-foot">
        <RouteLink to="projects" onNavigate={onNavigate} className="room-cta">
          See all projects
          <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
        </RouteLink>
      </div>
    </>
  )
}

export function WindowStrip({ onNavigate, phone = false }) {
  return (
    <div className="room-panel room-strip room-strip--window">
      <SeattleWindow compact phone={phone} />
      <div className="room-window-side">
        <p className="room-label room-label--accent">Hi, I’m Azaan</p>
        <p className="room-panel-blurb">Software engineer in Bellevue, WA: developer tools, intelligent systems, and web apps.{!phone && ' Click the window to look again.'}</p>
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

// The shelf's media sections, from interests.json. A list with no entries is left out.
const MEDIA_SECTIONS = [
  { id: 'movies', label: 'Movies' },
  { id: 'shows', label: 'TV shows' },
  { id: 'anime', label: 'Anime' },
].filter(({ id }) => interests[id].length > 0)

export function MediaShelves({ onOpen, compact = false }) {
  return (
    <>
      {MEDIA_SECTIONS.map(({ id, label }, index) => (
        <ErrorBoundary key={id} compact>
          <MediaSection id={id} title={label} entries={interests[id]} reverse={index % 2 === 1} onOpen={onOpen} compact={compact} />
        </ErrorBoundary>
      ))}
    </>
  )
}

export function MediaCredit() {
  if (!MEDIA_SECTIONS.length) return null
  return (
    <p className="mt-16 text-[0.7rem] leading-5" style={{ color: 'var(--color-text-secondary)' }}>
      Movie, show, and anime posters from{' '}
      <a className="hover-accent underline" href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer">TMDB</a>.
      This product uses the TMDB API but is not endorsed or certified by TMDB.
    </p>
  )
}

export function Football({ onNavigate }) {
  return (
    <>
      <ErrorBoundary compact><FantasySection /></ErrorBoundary>
      <div className="room-project-pair">
        <h3>My fantasy football tools</h3>
        <RoomProjects sports onNavigate={onNavigate} />
      </div>
    </>
  )
}
