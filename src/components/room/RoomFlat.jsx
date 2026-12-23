import { ArrowRight } from 'lucide-react'
import RoomProjects from './RoomProjects'
import ErrorBoundary from '../ErrorBoundary'
import FantasySection from '../interests/FantasySection'
import RouteLink from '../RouteLink'
import { CONTACT_LINKS, MEDIA_SECTIONS } from '../../data/room'
import { SeattleWindow } from './LiveBits'

export function DeskLinks({ onNavigate, onOpenProject, active, preview }) {
  return (
    <>
      <RoomProjects onOpenProject={onOpenProject} onNavigate={onNavigate} active={active} preview={preview} />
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

export function MediaCredit() {
  if (!MEDIA_SECTIONS.length) return null
  return (
    <p className="media-credit mt-16 text-[0.7rem] leading-5" style={{ color: 'var(--color-text-secondary)' }}>
      Movie, show, and anime posters from{' '}
      <a className="hover-accent underline" href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer">TMDB</a>.
      This product uses the TMDB API but is not endorsed or certified by TMDB.
    </p>
  )
}

export function Football({ onNavigate, onOpenProject, onSeason, onReplay }) {
  return (
    <>
      <ErrorBoundary compact><FantasySection onSeason={onSeason} onReplay={onReplay} /></ErrorBoundary>
      <div className="room-project-pair">
        <h3>My fantasy football tools</h3>
        <RoomProjects sports onNavigate={onNavigate} onOpenProject={onOpenProject} />
      </div>
    </>
  )
}
