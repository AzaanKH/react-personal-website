import { ArrowDown, BookOpen, ChevronRight, Gamepad2, Monitor, PanelsTopLeft, Sun } from 'lucide-react'
import { WALLS, objectsOnWall, CONTACT_LINKS } from '../data/room'
import RoomProjects from '../components/room/RoomProjects'
import { RecentlyPlayed, ScoreBug, SeattleWindow } from '../components/room/LiveBits'
import RouteLink from '../components/RouteLink'
import ErrorBoundary from '../components/ErrorBoundary'

const wallIcons = { desk: Monitor, screen: Gamepad2, shelf: BookOpen, window: Sun }

function Items({ items, label, onOpen }) {
  return (
    <div className="clay-items" role="group" aria-label={label}>
      {items.map(item => (
        <button type="button" key={item.id} data-inspect={item.id} aria-haspopup="dialog" onClick={() => onOpen(item.id)}>
          {item.title}
        </button>
      ))}
    </div>
  )
}

function Collection({ wall, onOpen, onNavigate, project, preview }) {
  const objects = objectsOnWall(wall)
  switch (wall) {
    case 'desk':
      return (
        <>
          <Items items={objects} label="Equipment" onOpen={onOpen} />
          <h3>Projects on the left monitor</h3>
          <RoomProjects active={project} preview={preview} onNavigate={onNavigate} />
        </>
      )
    case 'shelf':
      return (
        <>
          <Items items={objects.filter(item => !item.book && !item.source)} label="Keepsakes" onOpen={onOpen} />
          <h3>Books</h3>
          <Items items={objects.filter(item => item.book)} label="Books" onOpen={onOpen} />
          <h3>Movies and games</h3>
          <Items items={objects.filter(item => item.source)} label="Movies and games" onOpen={onOpen} />
        </>
      )
    case 'screen':
      return (
        <>
          <Items items={objects} label="Consoles" onOpen={onOpen} />
          <div className="clay-broadcast">
            <ErrorBoundary compact><ScoreBug /></ErrorBoundary>
            <ErrorBoundary compact><RecentlyPlayed limit={3} onOpen={onOpen} /></ErrorBoundary>
          </div>
          <h3>My fantasy football tools</h3>
          <RoomProjects sports onNavigate={onNavigate} />
        </>
      )
    case 'window':
      return (
        <>
          <SeattleWindow compact />
          <div className="clay-items">
            <RouteLink to="about" onNavigate={onNavigate}>About me</RouteLink>
            <RouteLink to="contact" onNavigate={onNavigate}>Contact</RouteLink>
            {CONTACT_LINKS.map(link => <a href={link.href} key={link.label} target="_blank" rel="noopener noreferrer">{link.label}</a>)}
          </div>
        </>
      )
  }
}

export default function ClayCollection({ view, select, onOpen, onGo, onNavigate, project, preview }) {
  const wall = WALLS.find(w => w.id === view)
  return (
    <div className="clay-collection" data-tour="walls">
      <nav aria-label="Walls" className={wall ? 'clay-tabs' : 'clay-directory'}>
        {wall && (
          <button type="button" aria-label="Room overview" title="Room overview" onClick={() => select('home')}>
            <PanelsTopLeft size={18} />
          </button>
        )}
        {WALLS.map(item => {
          const Icon = wallIcons[item.id]
          if (!wall) return (
            <a key={item.id} data-view={item.id} href={`#${item.id}`}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                select(item.id)
              }}>
              <small>{item.num}</small>
              <span><strong>{item.title}</strong>{item.blurb}</span>
              <ChevronRight size={18} />
            </a>
          )
          return (
            <button type="button" key={item.id} data-view={item.id} onClick={() => select(item.id)}
              aria-pressed={view === item.id} aria-label={item.title} title={item.title}>
              <Icon size={17} />{item.name}
            </button>
          )
        })}
      </nav>
      {wall && (
        <section aria-label={wall.title} className="clay-selection">
          <h2>{wall.title}</h2>
          <Collection project={project} preview={preview} key={view} wall={view} onOpen={onOpen} onNavigate={onNavigate} />
          <button type="button" className="clay-jump" onClick={() => onGo(view)}>Full section <ArrowDown size={15} /></button>
        </section>
      )}
    </div>
  )
}
