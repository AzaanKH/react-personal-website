import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import ErrorBoundary from '../components/ErrorBoundary'
import GamingSection from '../components/interests/GamingSection'
import { DeskLinks, Football, MediaCredit, MediaShelves, ObjectStrip, WindowStrip } from '../components/room/RoomFlat'
import SecretsHud from '../components/room/SecretsHud'
import RoomTour from '../components/room/RoomTour'
import { SHELF_GROUPS, WALLS } from '../data/room'
import { projects } from '../data/projects'
import useGameDay from '../lib/gameDay'
import { phoneLocation } from '../lib/roomLocation'
import AreaIcon from './AreaIcon'
import { StudioScene } from './Diorama'

const areas = {
  screen: {
    description: 'Consoles, Steam & fantasy football',
    groups: [
      { id: 'consoles', label: 'Consoles' },
      { id: 'gaming', label: 'Games' },
      { id: 'football', label: 'Fantasy football' },
    ],
  },
  shelf: {
    description: 'Books, games, movies & keepsakes',
    groups: SHELF_GROUPS.map(group => group.id === 'movies' ? { ...group, label: 'Film & TV' } : group),
  },
  desk: {
    description: 'My setup & projects',
    groups: [{ id: 'setup', label: 'Setup' }, { id: 'projects', label: 'Projects' }],
  },
  window: { description: 'Seattle views & contact links', groups: [] },
}

function Directory({ select }) {
  return (
    <nav className="mobile-directory" aria-label="Room areas">
      {WALLS.map(({ id, name }) => (
        <a key={id} href={`#view-${id}`} data-view={id} onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          select(id)
        }}>
          <AreaIcon id={id} />
          <span><strong>{name}</strong><small>{areas[id].description}</small></span>
          <ChevronRight size={17} aria-hidden="true" />
        </a>
      ))}
    </nav>
  )
}

function Collection({ view, group, onOpen, onNavigate, project }) {
  if (view === 'window') return <WindowStrip phone onNavigate={onNavigate} />
  switch (group.id) {
    case 'football':
      return <Football onNavigate={onNavigate} />
    case 'gaming':
      return <GamingSection compact onOpen={onOpen} />
    case 'movies':
      return <><MediaShelves compact onOpen={onOpen} /><MediaCredit /></>
    case 'projects':
      return <DeskLinks onNavigate={onNavigate} active={project} />
    default:
      return <ObjectStrip wall={view} group={group} label={group.label} onOpen={onOpen} />
  }
}

// One history entry per area. Changing the collection inside an area doesn't add
// steps to Safari's Back gesture. A shared link can return to the map in place.
export default function MobileRoom({ onOpen, onNavigate }) {
  const [location, setLocation] = useState(phoneLocation)
  const [inside, setInside] = useState(false)
  const [project, setProject] = useState(projects[0])
  const room = useRef(null)
  const tourButton = useRef(null)
  const game = useGameDay()
  const { view, section } = location
  const area = areas[view]
  const name = WALLS.find(item => item.id === view)?.name
  const group = area?.groups.find(item => item.id === location.group) ?? area?.groups[0]

  useEffect(() => {
    const follow = () => setLocation(phoneLocation())
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])

  useLayoutEffect(() => {
    const target = section && document.getElementById(section)
    if (target) target.scrollIntoView?.({ block: 'start' })
    else room.current.scrollIntoView?.({ block: 'start' })
    if (!document.querySelector('dialog[open]')) room.current.querySelector('h1').focus({ preventScroll: true })
  }, [view, section])

  function select(id) {
    window.history.pushState({ ...window.history.state, fromRoomMap: true, roomGroup: null }, '', `#view-${id}`)
    setLocation({ view: id })
  }

  function back() {
    if (window.history.state?.fromRoomMap) {
      window.history.back()
      return
    }
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    setLocation({ view: 'home' })
  }

  function browse(id) {
    // Replace old section hashes so a reload doesn't reopen an unrelated collection.
    const hash = ['gaming', 'football', 'movies'].includes(id) ? id : `view-${view}`
    window.history.replaceState({ ...window.history.state, roomGroup: id }, '', `#${hash}`)
    setLocation({ view, group: id })
    const collection = room.current.querySelector('.mobile-collection')
    const choices = collection.querySelector('.mobile-choices')
    // When the filters have stuck to the header, a new collection should start
    // just below them. Leave the camera in place when it's still on screen.
    if (collection.getBoundingClientRect().top < choices.getBoundingClientRect().top) {
      collection.scrollIntoView?.({ block: 'start' })
    }
    choices.querySelector(`[data-group="${id}"]`)?.focus({ preventScroll: true })
  }

  return (
    <div className="mobile-room page-shell" ref={room} onKeyDown={event => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
      if (area) back()
      else setInside(false)
    }}>
      <div className="mobile-room-bar">
        {area ? (
          <>
            <button type="button" className="mobile-back" onClick={back}>
              <ArrowLeft size={18} aria-hidden="true" /> Room
            </button>
            <h1 className="display-heading" tabIndex={-1}><AreaIcon id={view} />{name}</h1>
          </>
        ) : (
          <h1 className="display-heading" tabIndex={-1}>Azaan’s <em>room.</em></h1>
        )}
        <div data-tour="secrets"><SecretsHud key={view} /></div>
      </div>
      {!area && (
        <div className="mobile-room-guide">
          <p>Tap an icon to explore.</p>
          <button type="button" ref={tourButton} onClick={() => window.dispatchEvent(new Event('room-tour'))}>Quick tour</button>
        </div>
      )}
      <div className="clay-overview" data-focus={view} data-inside={inside || undefined}>
        <StudioScene phone inside={inside} setInside={setInside} toggleInside={() => setInside(!inside)}
          gameDay={game?.status === 'complete' ? undefined : game?.team}
          view={view} group={group?.id} browse={browse} onGo={select} onOpen={onOpen} onNavigate={onNavigate}
          selected={project} setProject={setProject} />
        {!area ? (
          <div className="mobile-destinations">
            <RoomTour phone triggerRef={tourButton} />
            <Directory select={select} />
          </div>
        ) : (
          <section className="mobile-collection" aria-label={name}>
            {group && (
              <div className="mobile-choices" role="group" aria-label={`Browse ${name}`}>
                {area.groups.map(item => (
                  <button type="button" key={item.id} data-group={item.id} aria-pressed={group === item}
                    onClick={() => browse(item.id)}>{item.label}</button>
                ))}
              </div>
            )}
            <ErrorBoundary compact key={group?.id}>
              <Collection view={view} group={group} onOpen={onOpen} onNavigate={onNavigate} project={project} />
            </ErrorBoundary>
          </section>
        )}
      </div>
    </div>
  )
}
