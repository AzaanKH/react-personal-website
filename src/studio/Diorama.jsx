import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Plus, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import RoomMark from '../components/RoomMark'
import RouteLink from '../components/RouteLink'
import SeasonalStudio from './SeasonalStudio'
import ClayCollection from './ClayCollection'
import { OBJECTS, objectById, WALLS } from '../data/room'
import { projects } from '../data/projects'

export default function Diorama(props) {
  const [project, setProject] = useState(projects[0])
  return <StudioScene {...props} selected={project} setProject={setProject} />
}

function StudioScene(props) {
  return (
    <SeasonalStudio view={props.view}>
      {scene => <Stage key={scene.season} {...scene} {...props} />}
    </SeasonalStudio>
  )
}

const shortcuts = ['ps5', 'notchrouter', 'pc', 'helmet', 'keyboard', 'ddia']

function Stage({ dark, season, sky, festive, onGo, onNavigate, view, onOpen, selected, setProject }) {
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
    const offline = () => setReady(false)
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
  }, [initialLight, season])
  useEffect(() => {
    if (ready) engine.current?.light(dark, sky, festive)
  }, [dark, ready, sky, festive])

  useEffect(() => {
    if (ready && view) {
      engine.current.focus(view)
    }
  }, [ready, view])
  useEffect(() => {
    if (ready) engine.current.project(project)
  }, [ready, project])

  function cycle(step) {
    setProject(current => projects[(projects.indexOf(current) + step + projects.length) % projects.length])
  }

  function changeView(active) {
    if (view) {
      engine.current.focus(view)
      return
    }
    setDetail(active)
    setZoomed(false)
    engine.current.focus(active ? 'desk' : 'home')
  }
  return (
    <div className="model">
      <div className="model-view">
        {!ready && <img className="model-poster" src={`/room/studio/${season}.webp`} alt="" />}
        <canvas ref={canvas} className={ready ? 'loaded' : ''} role="img"
          aria-label="Azaan’s desk and gaming setup in 3D"
          onPointerDown={event => engine.current?.start(event)}
          onPointerMove={event => engine.current?.drag(event)}
          onLostPointerCapture={() => engine.current?.end()} />
        <RouteLink className="clay-pin monitor-link" data-wall="projects" to="projects"
          slug={project?.slug} onNavigate={onNavigate} title={project?.name}
          aria-label={project && `Open ${project.name} case study`}
          style={{ visibility: ready && project ? 'visible' : 'hidden' }}>
          <ArrowUpRight size={16} />
        </RouteLink>
        {!onGo && shortcuts.map(id => (
          <RouteLink key={id} to="room" hash={id} onNavigate={onNavigate} data-wall={id === 'ddia' ? 'reading' : id}
            aria-label={objectById(id).title} title={objectById(id).title} className="model-object"
            style={{ visibility: ready && (!detail || objectById(id).wall === 'desk') ? 'visible' : 'hidden' }}>
            <Plus size={15} />
          </RouteLink>
        ))}
        {onGo && WALLS.map(wall => (
          <button key={wall.id} type="button" data-wall={wall.id} className="model-pin"
            style={{ visibility: ready && (!view || view === 'home') ? 'visible' : 'hidden' }}
            aria-label={wall.title} title={wall.title} onClick={() => onGo(wall.id)}>
            {wall.num}
          </button>
        ))}
        {view && OBJECTS.map(item => (
          <button type="button" key={item.id} className="clay-pin" data-wall={item.id}
            aria-label={item.title} title={item.title} aria-haspopup="dialog" tabIndex={-1}
            style={{ visibility: ready && view === item.wall ? 'visible' : 'hidden' }}
            data-narrow={item.book || item.source ? '' : undefined}
            onClick={() => onOpen(item.id)}><Plus size={14} /></button>
        ))}
        {ready && project && (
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
        <span>Drag to rotate</span>
        <button type="button" title="Turn right" aria-label="Turn right" onClick={() => engine.current.turn(1)}><ChevronRight /></button>
        <i />
        {!view && <button type="button" title={zoomed ? 'Zoom out' : 'Zoom in'} aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
          onClick={() => { if (detail) changeView(false); engine.current.zoom(!zoomed); setZoomed(!zoomed) }}>
          {zoomed ? <ZoomOut /> : <ZoomIn />}
        </button>}
        <button type="button" title="Reset view" aria-label="Reset view" onClick={() => changeView(false)}><RotateCcw /></button>
        {view ? (
          <button type="button" className="model-detail" onClick={() => onGo(view === 'home' ? 'desk' : 'home')}>
            <RoomMark />{view === 'home' ? 'Desk view' : 'Overview'}
          </button>
        ) : <button type="button" className="model-detail" aria-pressed={detail} onClick={() => changeView(!detail)}>
          <RoomMark />Desk view
        </button>}
      </div>
    </div>
  )
}

export function RoomOverview({ onGo, onOpen, onNavigate }) {
  const [view, setView] = useState('home')
  const [project, setProject] = useState(projects[0])
  const overview = useRef(null)
  function select(id) {
    // Still images cannot zoom. Follow the same real section links in that case.
    if (id !== 'home' && !overview.current.querySelector('canvas.loaded')) {
      onGo(id)
      return
    }
    setView(id)
    overview.current.scrollIntoView?.({ block: 'start' })
    requestAnimationFrame(() => {
      const target = id === 'home' ? '.clay-directory a' : '.clay-tabs [aria-pressed=true]'
      overview.current?.querySelector(target)?.focus({ preventScroll: true })
    })
  }
  return (
    <div className="clay-overview" ref={overview} data-focus={view}>
      <StudioScene view={view} onGo={select} onOpen={onOpen} onNavigate={onNavigate}
        selected={project} setProject={setProject} />
      <ClayCollection view={view} select={select} onGo={onGo} onOpen={onOpen} onNavigate={onNavigate}
        project={project} preview={setProject} />
    </div>
  )
}
