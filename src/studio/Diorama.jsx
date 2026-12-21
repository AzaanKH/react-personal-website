import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useIsPresent } from 'motion/react'
import { ArrowUpRight, DoorOpen, LogOut, ChevronLeft, ChevronRight, Gamepad2, Headphones, Keyboard, PcCase, Play, Plus, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import useGameDay from '../lib/gameDay'
import { usePageEntered } from '../lib/pageEntered'
import { useRoomSecrets } from '../lib/roomSecrets'
import SecretsHud, { SecretsTally } from '../components/room/SecretsHud'
import RoomMark from '../components/RoomMark'
import RouteLink from '../components/RouteLink'
import SeasonalStudio from './SeasonalStudio'
import ClayCollection from './ClayCollection'
import { collections, collectionHash, collectionLocation } from './collections'
import { OBJECTS, SHELF_GROUPS, WALLS, objectById } from '../data/room'
import { projects } from '../data/projects'
import { canReuseRoom, dropRoom, keepRoom, takeRoom, withdrawRoom } from './keptRoom'

export default function Diorama(props) {
  const [project, setProject] = useState(projects[0])
  return <StudioScene {...props} selected={project} setProject={setProject} />
}

export function StudioScene(props) {
  return (
    <SeasonalStudio view={props.view}>
      {(scene, mode) => <Stage key={mode} {...scene} {...props} />}
    </SeasonalStudio>
  )
}

// Each surface (Home, the Room's map) shows the peek once per page load, and
// not at all after the visitor has turned a room themselves.
const peeked = new Set()

// On the room page these pointer shortcuts repeat the accessible controls below.
const pointerOnly = { tabIndex: -1, 'aria-hidden': true }

const deskIcons = { headset: Headphones, controller: Gamepad2, keyboard: Keyboard, pc: PcCase, notchrouter: Play }
const keepsakeLabels = { 'minion-duo': 'Duo', minions: 'Trio', cap: 'Cap', helmet: 'Halo' }

function ObjectMark({ id, phone }) {
  if (phone && keepsakeLabels[id]) return <span className="keepsake-label">{keepsakeLabels[id]}</span>
  const Icon = deskIcons[id] ?? Plus
  return <Icon size={16} aria-hidden="true" />
}

function OverviewPins({ visible, onGo, onNavigate }) {
  return WALLS.map(({ id, name, homePin }) => {
    const props = {
      className: 'area-pin',
      'data-wall': id,
      style: { visibility: visible ? 'visible' : 'hidden' },
      children: <span>{name}{!onGo && homePin && <>{' '}<b>· {homePin.also}</b></>}</span>,
    }
    if (onGo) return <button type="button" key={id} {...props} {...pointerOnly} onClick={() => onGo(id)} />
    return <RouteLink key={id} {...props} to="room" hash={homePin?.hash ?? `view-${id}`} onNavigate={onNavigate} />
  })
}

// Home's count of the room's secrets. They're found in the Room, so it links there.
function SecretsLink({ onNavigate }) {
  const { found, total } = useRoomSecrets()
  return (
    <RouteLink to="room" className="secrets-key" onNavigate={onNavigate}>
      <SecretsTally found={found.length} total={total} />
    </RouteLink>
  )
}

function RoomLoading() {
  return (
    <span className="room-loading" role="status">
      <svg aria-hidden="true" width="72" height="56" viewBox="0 0 72 56" fill="none">
        <g className="lamp-light">
          <path d="M38 22 51 15 68 45H29Z" fill="#ffbf61" opacity=".22" />
          <ellipse cx="49" cy="45" rx="19" ry="3" fill="#ffbf61" opacity=".6" />
        </g>
        <path d="m17 45-8-20L32 9l7 5" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" />
        <circle cx="9" cy="25" r="4" fill="currentColor" />
        <path d="M7 47a10 5 0 0 1 20 0Z" fill="currentColor" />
        <circle cx="45" cy="21" r="5" fill="#ffbf61" />
        <path d="M34 26q-4-12 4-16 9-4 17 6Z" fill="var(--color-accent)" />
      </svg>
      Loading room…
    </span>
  )
}

function Stage({
  webgl, season, onBuild, dark, sky, festive, onGo, onNavigate, view, onOpen, selected, setProject,
  group, browse, inside, toggleInside, highlight, previewItem, setInside, gameDay, phone,
}) {
  const host = useRef()
  const canvas = useRef()
  const engine = useRef()
  // A room kept from an earlier page, or offered by the page now leaving, is ready
  // on the first frame (keptRoom.js).
  const [reusing] = useState(() => webgl && canReuseRoom(season))
  const [status, setStatus] = useState(reusing ? 'ready' : webgl ? 'loading' : 'static')
  const ready = status === 'ready'
  const loading = status === 'loading'
  const [detail, setDetail] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const [peeking, setPeeking] = useState(false)
  const entered = usePageEntered()
  const present = useIsPresent()
  // This page's room: { engine, canvas, season }, once built or taken.
  const room = useRef(null)
  // In-app navigation moves in from the overview; a direct visit opens on the wall.
  const startView = () => entered ? 'home' : view
  const keptHere = useEffectEvent(() => reusing ? takeRoom(season) : null)
  const startRoom = useEffectEvent((mountRoom, element) => {
    onBuild?.(season)
    return { engine: mountRoom(element, season, [dark, sky, festive], startView()), canvas: element, season }
  })
  const resumeRoom = useEffectEvent(engine => {
    engine.reset?.(startView())
    engine.attach?.()
  })
  const showStill = useEffectEvent(() => {
    onBuild?.(season)
    setStatus('static')
    setDetail(false)
    setInside?.(false)
  })
  const project = detail || view === 'desk' ? selected : undefined

  // The canvas isn't React's: it moves with its engine from page to page, so it's
  // placed in an empty host here, before the first paint.
  useLayoutEffect(() => {
    let cancelled = false
    let mine = keptHere()
    // A kept room this page can't use would only hold on to a WebGL context.
    if (!mine) dropRoom()
    const element = mine?.canvas ?? document.createElement('canvas')
    host.current.append(element)
    canvas.current = element
    const offline = () => {
      room.current = null
      if (mine) withdrawRoom(mine.engine)
      showStill()
    }
    element.addEventListener('webglcontextlost', offline)
    if (mine) {
      room.current = mine
      engine.current = mine.engine
      resumeRoom(mine.engine)
    } else if (webgl) {
      // The room this page rendered for went elsewhere: build one after all.
      if (reusing) queueMicrotask(() => { if (!cancelled) setStatus('loading') })
      // On a direct visit or with reduced motion there is no page entrance.
      // Give the browser one paint to start the lamp timer before synchronous
      // WebGL setup can block it. Fetch the renderer and weather in parallel.
      const painted = entered ?? new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)))
      Promise.all([import('./camera'), painted]).then(([{ mountRoom }]) => {
        if (cancelled) return
        if (!element.getContext('webgl2', { antialias: true, alpha: true })) return offline()
        mine = room.current = startRoom(mountRoom, element)
        engine.current = mine.engine
        // WebGL setup can run past the lamp delay. Reveal the drawn canvas
        // before WebKit paints an extra frame of the loading state.
        flushSync(() => setStatus('ready'))
      }).catch(error => {
        if (cancelled) return
        console.warn('Using the still room view', error)
        offline()
      })
    }
    return () => {
      cancelled = true
      element.removeEventListener('webglcontextlost', offline)
      engine.current = null
      canvas.current = null
      if (room.current) {
        room.current.engine.detach?.()
        keepRoom(room.current)
      } else mine?.engine.dispose()
      room.current = null
      element.remove()
    }
  }, [entered, reusing, webgl])
  // The next page renders as this one's exit ends, before this unmounts. Offer the
  // room while it fades out, so that page knows it can show it from its first frame.
  useLayoutEffect(() => {
    if (!room.current) return
    if (present) withdrawRoom(room.current.engine) // the exit was called off
    else keepRoom(room.current)
  }, [present])
  useLayoutEffect(() => {
    const element = canvas.current
    element.className = ready ? 'loaded' : ''
    element.setAttribute('role', 'img')
    element.setAttribute('aria-label', inside
      ? 'Inside Azaan’s studio. Drag or use the left and right arrows to look around.'
      : 'Azaan’s desk and gaming setup in 3D')
    if (inside || (phone && ready)) element.tabIndex = 0
    else element.removeAttribute('tabindex')
  }, [ready, inside, phone])
  useEffect(() => {
    if (ready) engine.current?.light(dark, sky, festive)
  }, [dark, ready, sky, festive])

  useEffect(() => {
    if (ready && view) engine.current?.focus(view, inside)
  }, [ready, view, inside])
  useEffect(() => {
    if (ready) engine.current?.project(project)
  }, [ready, project])

  useEffect(() => {
    if (ready) engine.current?.lift?.(highlight)
  }, [ready, highlight])

  // Once the overview is mostly on screen, swing the room and ping the labels
  // so it reads as something to turn and tap, not a picture.
  const surface = onGo ? 'room' : 'home'
  const overview = !view || view === 'home'
  useEffect(() => {
    if (!ready || !overview || inside || peeked.has(surface) || !engine.current?.peek) return
    // The navigation entry stays 'reload' on later client-side visits. Only
    // skip the hint for the surface that was actually refreshed.
    if (!entered && performance.getEntriesByType?.('navigation')[0]?.type === 'reload') {
      peeked.add(surface)
      return
    }
    let timer
    const watcher = new IntersectionObserver(([entry]) => {
      clearTimeout(timer)
      if (!entry.isIntersecting) return
      timer = setTimeout(() => {
        if (peeked.has(surface)) return
        peeked.add(surface)
        watcher.disconnect()
        setPeeking(true)
        engine.current?.peek().then(() => setPeeking(false))
      }, 500)
    }, { threshold: .6 })
    watcher.observe(canvas.current)
    return () => {
      clearTimeout(timer)
      watcher.disconnect()
    }
  }, [ready, overview, inside, surface, entered])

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
        <div className="model-view" data-loading={loading || undefined} data-preview={highlight || undefined} data-peek={peeking || undefined} data-tour={phone && view === 'home' ? 'walls' : undefined}>
          {loading && <RoomLoading />}
          {typeof window === 'undefined' && <noscript><img className="model-poster" src="/room/studio/original.webp" alt="" /></noscript>}
          {status === 'static' && <img className="model-poster" data-dim={dark || undefined} src={`/room/studio/${season}.webp`} alt="" />}
          {/* Holds the room's canvas (placed above); its events bubble up to here. */}
          <div ref={host} className="model-canvas" onKeyDown={look}
            onPointerDown={event => {
              peeked.add(surface)
              engine.current?.start(event)
            }}
            onPointerMove={event => engine.current?.drag(event)}
            onPointerUp={event => {
              const bank = browse && engine.current?.tapBank(event)
              if (bank) browse(bank)
            }}
            onLostPointerCapture={() => engine.current?.end()} />
          <RouteLink className="clay-pin monitor-link" data-wall="projects" to="projects"
            slug={project?.slug} onNavigate={onNavigate} title={project?.name}
            aria-label={project && `Open ${project.name} case study`}
            style={{ visibility: ready && project && (!phone || group === 'projects') ? 'visible' : 'hidden' }}>
            <ArrowUpRight size={16} />
          </RouteLink>
          <OverviewPins visible={!detail && (!view || view === 'home')} onGo={onGo} onNavigate={onNavigate} />
          {onGo && SHELF_GROUPS.filter(item => item.id !== 'keepsakes').map(({ id, label }) => (
            <button type="button" key={id} data-wall={id} className="area-pin" {...pointerOnly}
              style={{ visibility: ready && view === 'shelf' ? 'visible' : 'hidden' }}
              aria-pressed={group === id} onClick={() => browse(id)}>
              <span>{label}</span>
            </button>
          ))}
          {onGo && <button type="button" data-wall="watch" className="area-pin" {...pointerOnly}
            style={{ visibility: ready && view === 'screen' && group === 'consoles' ? 'visible' : 'hidden' }}
            onClick={() => browse('movies')}><span>Watch on TV</span></button>}
          {onGo && <button type="button" data-wall="consoles" className="area-pin" {...pointerOnly}
            style={{ visibility: ready && view === 'screen' && group !== 'consoles' ? 'visible' : 'hidden' }}
            onClick={() => browse('consoles')}><span>{phone ? 'See consoles' : 'All consoles'}</span></button>}
          {OBJECTS.map(item => {
            if (!onGo && item.wall !== 'desk') return null
            const visible = item.stage.type === 'clip'
              ? project?.slug === item.id && (!phone || group === 'projects')
              : (detail || view === item.wall) && group !== 'projects'
            const props = {
              'data-wall': item.id,
              'aria-label': item.title,
              title: item.wall === 'shelf' ? undefined : item.title,
              style: { visibility: ready && visible ? 'visible' : 'hidden' },
            }
            if (!onGo) return (
              <RouteLink key={item.id} {...props} to="room" hash={item.id} onNavigate={onNavigate} className="model-object">
                <ObjectMark id={item.id} />
              </RouteLink>
            )
            return (
              <button type="button" key={item.id} {...props} className="clay-pin" aria-haspopup="dialog" {...pointerOnly}
                data-highlight={highlight === item.id ? '' : undefined}
                onPointerEnter={e => {
                  if (e.pointerType === 'mouse') previewItem?.(item)
                }}
                onPointerLeave={() => previewItem?.(null)}
                data-keepsake={item.stage.model || item.stage.type === 'plush' ? item.id : undefined}
                data-game-day={gameDay && item.team === gameDay ? '' : undefined}
                data-narrow={item.book || item.source ? '' : undefined}
                data-bank={item.wall === 'screen' ? 'consoles' : SHELF_GROUPS.find(group => group.matches(item) && group.id !== 'keepsakes')?.id}
                onClick={() => onOpen(item.id)}><ObjectMark id={item.id} phone={phone} /></button>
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
      {ready && detail && <p className="desk-hint">Select gear to open it in the Room.</p>}
      <div className="model-toolbar" style={{ visibility: ready ? 'visible' : 'hidden' }}>
        <button type="button" title="Turn left" aria-label="Turn left" onClick={() => { peeked.add(surface); engine.current.turn(-1) }}><ChevronLeft /></button>
        <span>{inside ? 'Drag to look' : 'Drag to rotate'}</span>
        <button type="button" title="Turn right" aria-label="Turn right" onClick={() => { peeked.add(surface); engine.current.turn(1) }}><ChevronRight /></button>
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
        {/* Shown before the scene is ready too, so it works with the static fallback. */}
        {!view && <div className="secrets-slot" style={{ visibility: 'visible' }}><SecretsLink onNavigate={onNavigate} /></div>}
        {view && !phone && <div className="secrets-slot" style={{ visibility: 'visible' }} data-tour="secrets"><SecretsHud placement="toolbar" /></div>}
      </div>
    </div>
  )
}

export function RoomOverview({ onOpen, onNavigate }) {
  const [location, setLocation] = useState(collectionLocation)
  const { view } = location
  // Desktop shows the desk setup and its projects side by side with the scene.
  const group = location.group === 'projects' ? 'setup' : location.group ?? collections[view]?.[0]?.id
  const [highlight, setHighlight] = useState(null)
  const [inside, setInside] = useState(false)
  const game = useGameDay()
  const gameDay = game?.status === 'complete' ? undefined : game?.team
  const [project, setProject] = useState(projects[0])
  const overview = useRef(null)
  useEffect(() => {
    function followLink() {
      const next = collectionLocation()
      setLocation(next)
      setHighlight(null)
      if (next.view === 'home') setInside(false)
      else overview.current?.scrollIntoView?.({ block: 'start' })
    }
    function navigate() {
      followLink()
      if (document.querySelector('dialog[open]')) return
      requestAnimationFrame(() => {
        if (document.querySelector('dialog[open]')) return
        overview.current?.querySelector('.shelf-filters [aria-pressed=true], .clay-directory a, .clay-selection h2')?.focus({ preventScroll: true })
      })
    }
    followLink()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  function previewItem(item) {
    setHighlight(item?.id ?? null)
  }

  function toggleInside() {
    if (inside) return select('home', '.enter-room')
    setInside(true)
    setHighlight(null)
    requestAnimationFrame(() => {
      overview.current?.scrollIntoView?.({ block: 'start' })
      overview.current?.querySelector('canvas')?.focus({ preventScroll: true })
    })
  }

  // Switching filters stays within one desktop visit. Shareable hashes also
  // restore the right collection when a visitor changes their window size.
  function changeArea(id, section) {
    const hash = collectionHash(id, section)
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + hash)
    setLocation({ view: id, group: section })
    setHighlight(null)
  }

  function browse(id) {
    changeArea(view, id)
    requestAnimationFrame(() => {
      const target = overview.current?.querySelector('.shelf-filters [aria-pressed=true]')
      target?.focus({ preventScroll: true })
      target?.scrollIntoView?.({ block: 'nearest' })
    })
  }

  function select(id, focusTarget) {
    if (id === 'home') setInside(false)
    changeArea(id)
    requestAnimationFrame(() => {
      // The close-up can be taller than the overview on a short laptop.
      overview.current?.scrollIntoView?.({ block: 'start' })
      const origin = view === 'home' ? '.clay-directory a' : `.clay-directory [data-view="${view}"]`
      const target = focusTarget ?? (id === 'home' ? origin : '.clay-tabs [aria-pressed=true]')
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
        view={view} group={group} expandMovies={location.expandMovies} browse={browse} select={select} onOpen={onOpen} onNavigate={onNavigate}
        project={project} preview={setProject} />
    </div>
  )
}
