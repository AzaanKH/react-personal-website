import { ArrowDown, BookOpen, ChevronRight, Gamepad2, Monitor, PanelsTopLeft, Sun } from 'lucide-react'
import { WALLS, SHELF_GROUPS, objectsOnWall, CONTACT_LINKS } from '../data/room'
import RoomProjects from '../components/room/RoomProjects'
import { RecentlyPlayed, ScoreBug, SeattleWindow } from '../components/room/LiveBits'
import RouteLink from '../components/RouteLink'
import ErrorBoundary from '../components/ErrorBoundary'

const wallIcons = { desk: Monitor, screen: Gamepad2, shelf: BookOpen, window: Sun }

const sectionLinks = {
  shelf: 'Browse the full shelf',
  screen: 'Football and gaming',
  desk: 'More from my desk',
  window: 'Contact links',
}

function Items({ items, label, onOpen, browse = false, highlight, setHighlight }) {
  return (
    <div className="clay-items" role="group" aria-label={label}
      data-browse={browse ? label : undefined} tabIndex={browse ? -1 : undefined}>
      {items.map(item => (
        <button type="button" key={item.id} data-inspect={item.id}
          data-highlight={highlight === item.id ? '' : undefined}
          onPointerEnter={e => { if (e.pointerType === 'mouse') setHighlight?.(item.id) }}
          onPointerLeave={() => setHighlight?.(null)}
          onFocus={() => setHighlight?.(item.id)} onBlur={() => setHighlight?.(null)}
          aria-haspopup="dialog" onClick={() => onOpen(item.id)}>
          {item.stage.type === 'poster' && (
            <img src={item.stage.src} alt="" width="26" height="36" onError={e => { e.currentTarget.hidden = true }} />
          )}
          {item.title}
          {browse && <ChevronRight size={16} aria-hidden="true" />}
        </button>
      ))}
    </div>
  )
}

function Collection({ highlight, setHighlight, wall, group, setGroup, onOpen, onNavigate, project, preview }) {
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
    case 'shelf': {
      const active = SHELF_GROUPS.find(item => item.id === group)
      return (
        <>
          <div className="shelf-filters" role="group" aria-label="Browse the shelf">
            {SHELF_GROUPS.map(({ id, label }) => (
              <button type="button" key={id} aria-pressed={id === group} onClick={() => setGroup(id)}>
                {label}
              </button>
            ))}
          </div>
          <Items items={objects.filter(active.matches)} label={active.label} onOpen={onOpen} browse highlight={highlight} setHighlight={setHighlight} />
        </>
      )
    }
    case 'screen':
      return (
        <>
          <Items items={objects} label="Consoles" onOpen={onOpen} browse />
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

export default function ClayCollection({ inside, highlight, setHighlight, view, group, setGroup, select, onOpen, onGo, onNavigate, project, preview }) {
  const tabs = inside || view !== 'home'
  const wall = WALLS.find(w => w.id === view)
  return (
    <div className="clay-collection" data-tour="walls">
      <nav aria-label="Walls" className={tabs ? 'clay-tabs' : 'clay-directory'}>
        {tabs && (
          <button type="button" aria-label="Room overview" title="Room overview" aria-pressed={view === 'home'} onClick={() => select('home')}>
            <PanelsTopLeft size={18} /><span>Room</span>
          </button>
        )}
        {WALLS.map(item => {
          const Icon = wallIcons[item.id]
          if (!tabs) return (
            <a key={item.id} data-view={item.id} href={`#${item.id}`}
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                select(item.id)
              }}>
              <Icon size={21} aria-hidden="true" />
              <span><strong>{item.title}</strong><small>{item.blurb}</small></span>
              <ChevronRight size={18} />
            </a>
          )
          return (
            <button type="button" key={item.id} data-view={item.id} onClick={() => select(item.id)}
              aria-pressed={view === item.id} aria-label={item.title} title={item.title}>
              <Icon size={17} />{item.pin ?? item.name}
            </button>
          )
        })}
      </nav>
      {wall && (
        <section aria-label={wall.title} className="clay-selection">
          <h2>{wall.title}</h2>
          <Collection highlight={highlight} setHighlight={setHighlight} group={group} setGroup={setGroup} project={project} preview={preview} key={view} wall={view} onOpen={onOpen} onNavigate={onNavigate} />
          <button type="button" className="clay-jump" onClick={() => onGo(view === 'screen' ? 'football' : view)}>
            {sectionLinks[view]} <ArrowDown size={15} />
          </button>
        </section>
      )}
    </div>
  )
}
