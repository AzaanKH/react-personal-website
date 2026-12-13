import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, DoorOpen, LogOut, ChevronLeft, ChevronRight, Plus, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import useGameDay from '../lib/gameDay'
import RoomMark from '../components/RoomMark'
import RouteLink from '../components/RouteLink'
import SeasonalStudio from './SeasonalStudio'
import ClayCollection from './ClayCollection'
import AreaIcon from './AreaIcon'
import { OBJECTS, SHELF_GROUPS, WALLS, objectById } from '../data/room'
import { projects } from '../data/projects'

export default function Diorama(props) {
  const [project, setProject] = useState(projects[0])
  return <StudioScene {...props} selected={project} setProject={setProject} />
}

export function StudioScene(props) {
  return (
    <SeasonalStudio view={props.view}>
      {scene => <Stage key={scene.season} {...scene} {...props} />}
    </SeasonalStudio>
  )
}

// On the room page these pointer shortcuts repeat the accessible controls below.
const pointerOnly = { tabIndex: -1, 'aria-hidden': true }

function OverviewPins({ visible, onGo, onNavigate, phone }) {
  return WALLS.map(({ id, name, pin }) => {
    const props = {
      className: 'area-pin',
      'data-wall': id,
      style: { visibility: visible ? 'visible' : 'hidden' },
      children: <span>{phone ? <AreaIcon id={id} /> : pin ?? name}</span>,
      'aria-label': phone ? name : undefined,
    }
    if (onGo) return <button type="button" key={id} {...props} {...pointerOnly} onClick={() => onGo(id)} />
    // Home highlights the three collections. Window is on the full room map.
    if (id === 'window') return null
    return <RouteLink key={id} {...props} to="room" hash={`view-${id}`} onNavigate={onNavigate} />
  })
}

function Stage({
  dark, season, sky, festive, onGo, onNavigate, view, onOpen, selected, setProject,
  group, browse, inside, toggleInside, highlight, previewItem, setInside, gameDay, phone,
}) {
  const canvas = useRef()
  const engine = useRef()
  const [ready, setReady] = useState(false)
  const [detail, setDetail] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const [initialLight] = useState([dark, sky, festive])
  const project = detail || view === 'desk' ? selected : undefined

  useEffect(() => {
    if (!window.WebGL2RenderingContext) return
    let cancelled = false
    const element = canvas.current
    const offline = () => {
      setReady(false)
      setDetail(false)
      setInside?.(false)
    }
    element.addEventListener('webglcontextlost', offline)
    import('./camera').then(({ mountRoom }) => {
      if (cancelled || !element.getContext('webgl2', { antialias: true, alpha: true })) return
      engine.current = mountRoom(element, season, initialLight)
      setReady(true)
    }).catch(error => console.warn('Using the still room view', error))
    return () => {
      cancelled = true
      element.removeEventListener('webglcontextlost', offline)
      engine.current?.dispose()
      engine.current = null
    }
  }, [initialLight, season, setInside])
  useEffect(() => {
    if (ready) engine.current?.light(dark, sky, festive)
  }, [dark, ready, sky, festive])

  useEffect(() => {
    if (ready && view) engine.current.focus(view, inside)
  }, [ready, view, inside])
  useEffect(() => {
    if (ready) engine.current.project(project)
  }, [ready, project])

  function look(event) {
    if (!(inside || phone) || !ready || event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      engine.current.turn(event.key === 'ArrowLeft' ? -1 : 1)
    }
  }

  function cycle(step) {
    setProject(current => projects[(projects.indexOf(current) + step + projects.length) % projects.length])
  }

  function changeView(active) {
    if (view) {
      engine.current.focus(view, inside)
      return
    }
    setDetail(active)
    setZoomed(false)
    engine.current.focus(active ? 'desk' : 'home')
  }
  return (
    <div className="model">
      <div className="model-stage">
        <div className="model-view" data-preview={highlight || undefined} data-tour={phone && view === 'home' ? 'walls' : undefined}>
          {!ready && <img className="model-poster" src={`/room/studio/${season}.webp`} alt="" />}
          <canvas ref={canvas} className={ready ? 'loaded' : ''} role="img"
            aria-label={inside ? 'Inside Azaan’s studio. Drag or use the left and right arrows to look around.' : 'Azaan’s desk and gaming setup in 3D'}
            tabIndex={inside || (phone && ready) ? 0 : undefined} onKeyDown={look}
            onPointerDown={event => engine.current?.start(event)}
            onPointerMove={event => engine.current?.drag(event)}
            onPointerUp={event => {
              const bank = browse && engine.current?.tapBank(event)
              if (bank) browse(bank)
            }}
            onLostPointerCapture={() => engine.current?.end()} />
          <RouteLink className="clay-pin monitor-link" data-wall="projects" to="projects"
            slug={project?.slug} onNavigate={onNavigate} title={project?.name}
            aria-label={project && `Open ${project.name} case study`}
            style={{ visibility: ready && project ? 'visible' : 'hidden' }}>
            <ArrowUpRight size={16} />
          </RouteLink>
          <OverviewPins phone={phone} visible={!detail && (!view || view === 'home')} onGo={onGo} onNavigate={onNavigate} />
          {onGo && SHELF_GROUPS.filter(item => item.id !== 'keepsakes').map(({ id, label }) => (
            <button type="button" key={id} data-wall={id} className="area-pin" {...pointerOnly}
              style={{ visibility: ready && view === 'shelf' ? 'visible' : 'hidden' }}
              aria-pressed={group === id} onClick={() => browse(id)}>
              <span>{phone && id === 'movies' ? 'Film & TV' : label}</span>
            </button>
          ))}
          {onGo && <button type="button" data-wall="consoles" className="area-pin" {...pointerOnly}
            style={{ visibility: ready && view === 'screen' && !(phone && group === 'consoles') ? 'visible' : 'hidden' }}
            onClick={() => browse('consoles')}><span>{phone ? 'Consoles' : 'All consoles'}</span></button>}
          {OBJECTS.map(item => {
            if (!onGo && item.wall !== 'desk') return null
            const props = {
              'data-wall': item.id,
              'aria-label': item.title,
              title: item.wall === 'shelf' ? undefined : item.title,
              style: { visibility: ready && (detail || view === item.wall) && group !== 'projects' ? 'visible' : 'hidden' },
            }
            if (!onGo) return (
              <RouteLink key={item.id} {...props} to="room" hash={item.id} onNavigate={onNavigate} className="model-object">
                <Plus size={15} />
              </RouteLink>
            )
            return (
              <button type="button" key={item.id} {...props} className="clay-pin" aria-haspopup="dialog" {...pointerOnly}
                data-highlight={highlight === item.id ? '' : undefined}
                onPointerEnter={e => {
                  if (item.wall === 'shelf' && e.pointerType === 'mouse') previewItem?.(item)
                }}
                onPointerLeave={() => previewItem?.(null)}
                data-keepsake={item.stage.model ? item.id : undefined}
                data-game-day={gameDay && item.team === gameDay ? '' : undefined}
                data-narrow={item.book || item.source ? '' : undefined}
                data-bank={item.wall === 'screen' ? 'consoles' : SHELF_GROUPS.find(group => group.matches(item) && group.id !== 'keepsakes')?.id}
                onClick={() => onOpen(item.id)}><Plus size={14} /></button>
            )
          })}
          {highlight && view === 'shelf' && (
            <span className="shelf-caption" aria-hidden="true">{objectById(highlight).title}</span>
          )}
        </div>
        {ready && project && (!phone || group === 'projects') && (
          <div className="monitor-switch" role="group" aria-label="Desk projects">
            <button type="button" aria-label="Previous project" onClick={() => cycle(-1)}><ChevronLeft size={18} /></button>
            <RouteLink to="projects" slug={project.slug} onNavigate={onNavigate} aria-live="polite">
              {project.name} <ArrowUpRight size={15} />
            </RouteLink>
            <button type="button" aria-label="Next project" onClick={() => cycle(1)}><ChevronRight size={18} /></button>
          </div>
        )}
      </div>
      <div className="model-toolbar" style={{ visibility: ready ? 'visible' : 'hidden' }}>
        <button type="button" title="Turn left" aria-label="Turn left" onClick={() => engine.current.turn(-1)}><ChevronLeft /></button>
        <span>{inside ? 'Drag to look' : 'Drag to rotate'}</span>
        <button type="button" title="Turn right" aria-label="Turn right" onClick={() => engine.current.turn(1)}><ChevronRight /></button>
        <i />
        {!view && <button type="button" title={zoomed ? 'Zoom out' : 'Zoom in'} aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
          onClick={() => { if (detail) changeView(false); engine.current.zoom(!zoomed); setZoomed(!zoomed) }}>
          {zoomed ? <ZoomOut /> : <ZoomIn />}
        </button>}
        <button type="button" className="model-reset" title="Reset view" aria-label="Reset view" onClick={() => changeView(false)}><RotateCcw /></button>
        {view && (!phone || view === 'home') && (
          <button type="button" data-tour={ready ? 'inside' : undefined} className="model-detail enter-room"
            onClick={toggleInside}>
            {inside ? <LogOut /> : <DoorOpen />}{phone ? (inside ? 'Outside view' : 'Inside view') : (inside ? 'Exit room' : 'Enter room')}
          </button>
        )}
        {!view && <button type="button" className="model-detail" aria-pressed={detail} onClick={() => changeView(!detail)}>
          <RoomMark />Desk view
        </button>}
      </div>
    </div>
  )
}

// #view-shelf opens the close-up. #shelf still links to the full section,
// and an object link like #ddia still opens its individual card.
function linkedView() {
  if (typeof window === 'undefined') return 'home'
  return WALLS.find(wall => window.location.hash === `#view-${wall.id}`)?.id ?? 'home'
}

export function RoomOverview({ onGo, onOpen, onNavigate }) {
  const [view, setView] = useState(linkedView)
  const [group, setGroup] = useState('books')
  const [highlight, setHighlight] = useState(null)
  const [inside, setInside] = useState(false)
  const game = useGameDay()
  const gameDay = game?.status === 'complete' ? undefined : game?.team
  const [project, setProject] = useState(projects[0])
  const overview = useRef(null)
  useEffect(() => {
    function followLink() {
      const id = linkedView()
      setView(id)
      setHighlight(null)
      if (id !== 'home') overview.current?.scrollIntoView?.({ block: 'start' })
    }
    followLink()
    window.addEventListener('hashchange', followLink)
    return () => window.removeEventListener('hashchange', followLink)
  }, [])

  function previewItem(item) {
    setHighlight(item?.id ?? null)
    if (item) setGroup(SHELF_GROUPS.find(group => group.matches(item)).id)
  }

  function toggleInside() {
    setInside(!inside)
    setHighlight(null)
    if (inside) select('home')
    requestAnimationFrame(() => {
      overview.current?.scrollIntoView?.({ block: 'start' })
      const target = inside ? '.enter-room' : 'canvas'
      overview.current?.querySelector(target)?.focus({ preventScroll: true })
    })
  }

  function browse(id) {
    if (id !== 'consoles') setGroup(id)
    requestAnimationFrame(() => {
      const list = overview.current?.querySelector('[data-browse]')
      list?.focus({ preventScroll: true })
      // Reveal the first choice without scrolling the other image labels
      // behind the fixed header on shorter phones.
      list?.firstElementChild?.scrollIntoView?.({ block: 'nearest' })
    })
  }

  function select(id) {
    // When the static poster is in use the shelf and console pickers still work.
    if ((id === 'desk' || id === 'window') && !overview.current.querySelector('canvas.loaded')) {
      onGo(id)
      return
    }
    if (linkedView() !== 'home') {
      const hash = id === 'home' ? '' : `#view-${id}`
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + hash)
    }
    setHighlight(null)
    setView(id)
    overview.current.scrollIntoView?.({ block: 'start' })
    requestAnimationFrame(() => {
      const target = id === 'home' && !inside ? '.clay-directory a' : '.clay-tabs [aria-pressed=true]'
      overview.current?.querySelector(target)?.focus({ preventScroll: true })
    })
  }
  return (
    <div className="clay-overview" ref={overview} data-focus={view} data-inside={inside || undefined}
      onKeyDown={e => {
        if (inside && e.key === 'Escape' && !document.querySelector('dialog[open]')) toggleInside()
      }}>
      <StudioScene inside={inside} setInside={setInside} gameDay={gameDay} toggleInside={toggleInside} highlight={highlight} previewItem={previewItem}
        view={view} group={group} browse={browse} onGo={select} onOpen={onOpen} onNavigate={onNavigate}
        selected={project} setProject={setProject} />
      <ClayCollection inside={inside} highlight={highlight} setHighlight={setHighlight}
        view={view} group={group} setGroup={setGroup} select={select} onGo={onGo} onOpen={onOpen} onNavigate={onNavigate}
        project={project} preview={setProject} />
    </div>
  )
}
