import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { CircleQuestionMark, DoorOpen, LogOut, ChevronLeft, ChevronRight, Gamepad2, Headphones, Keyboard, PcCase, Plus, RotateCcw } from 'lucide-react'
import useGameDay from '../lib/gameDay'
import useCurrentRead from '../lib/currentRead'
import { usePageEntered } from '../lib/pageEntered'
import SecretsHud from '../components/room/SecretsHud'
import LookMenu from './LookMenu'
import RoomLoading from './RoomLoading'
import SceneLabel from './SceneLabel'
import SeasonalStudio from './SeasonalStudio'
import ClayCollection from './ClayCollection'
import { collections, collectionHash, collectionLocation } from './collections'
import { OBJECTS, SHELF_GROUPS, WALLS, objectById } from '../data/room'
import { getProject, openFacts, projects } from '../data/projects'
import { usePrefersReducedMotion } from '../lib/motion'
import { screenOf } from './framing'
import useRoomProject from './useRoomProject'
import useSeasonDrive, { driveLabel, useDriveOnTv } from './useSeasonDrive'
import useStudioRoom, { useDragThrough, usePeek } from './useStudioRoom'

export function StudioScene(props) {
  return (
    <SeasonalStudio view={props.view}>
      {(scene, mode) => <Stage key={mode} {...scene} {...props} />}
    </SeasonalStudio>
  )
}

// A phone's room reaches the edges of the screen, where a swipe goes back a page.
const EDGE = 24
const atEdge = ({ pointerType, clientX }) => pointerType === 'touch' && (clientX < EDGE || clientX > window.innerWidth - EDGE)

// These pointer shortcuts repeat the accessible controls below.
const pointerOnly = { tabIndex: -1, 'aria-hidden': true }

const gearIcons = { headset: Headphones, controller: Gamepad2, keyboard: Keyboard, pc: PcCase }
const keepsakeLabels = { 'minion-duo': 'Duo', minions: 'Trio', cap: 'Cap', helmet: 'Halo' }

function ObjectMark({ id, phone }) {
  if (phone && keepsakeLabels[id]) return <span className="keepsake-label">{keepsakeLabels[id]}</span>
  const Icon = gearIcons[id] ?? Plus
  return <Icon size={16} aria-hidden="true" />
}

// The map's labels. They're dots until the room has swung (`waiting`), then their names
// pop out. Pointing at one, or reaching it with the keyboard, opens it, one at a time. They're the
// only way from the map to its areas, so they're real buttons, unlike the room's other marks.
// While a project is pointed at (`lit`), its own label takes the place of "Projects".
function OverviewPins({ visible, waiting, phone, lit, near, setNear, onGo, ...dragThrough }) {
  const pins = WALLS.map(({ id, name, short, hint }) => {
    const props = {
      ...dragThrough,
      className: 'area-pin wall-label',
      'aria-label': name,
      'data-tour': id === 'desk' && visible ? 'projects' : undefined,
      'data-wall': id,
      'data-state': !visible || lit && id === 'desk' ? 'off' : near === id ? 'open' : waiting ? 'dot' : 'name',
      onPointerEnter: event => { if (event.pointerType === 'mouse') setNear(id) },
      onPointerLeave: () => setNear(null),
      onFocus: event => { if (!phone && event.target.matches(':focus-visible')) setNear(id) },
      onBlur: () => setNear(null),
      style: { visibility: visible ? 'visible' : 'hidden' },
    }
    const label = (
      <>
        <SceneLabel small name={short ? <>{short}<span className="label-rest">{name.slice(short.length)}</span></> : name} />
        <SceneLabel name={name} detail={hint} />
      </>
    )
    return (
      <button type="button" key={id} {...props} onClick={() => {
        setNear(null)
        onGo(id)
      }}>{label}</button>
    )
  })
  // Always in the page (bindPins), but a landmark only while they show.
  return <div className="room-areas" data-tour={visible ? 'walls' : undefined} role={visible ? 'navigation' : undefined} aria-label={visible ? 'Around the room' : undefined}>{pins}</div>
}

// The projects' names under their screens, in the close-up of all five. On the map, only the
// one being pointed at.
// (Always in the page, as the camera finds the room's labels once, when it's built.)
function ProjectPins({ visible, view, lit, setLit, onOpen, ...dragThrough }) {
  return projects.map(project => {
    const state = !visible ? 'off' : lit === project.slug ? 'open' : view === 'desk' ? 'name' : 'off'
    const { name, subtitle } = openFacts(project)
    return (
      <button type="button" key={project.slug} className="area-pin wall-label" data-wall={screenOf(project)} {...pointerOnly} {...dragThrough}
        data-state={state} onClick={() => onOpen(project)}
        onPointerEnter={event => { if (event.pointerType === 'mouse') setLit(project.slug) }}
        onPointerLeave={() => setLit(null)}
        style={{ visibility: state === 'off' ? 'hidden' : 'visible' }}>
        <SceneLabel small name={name} />
        <SceneLabel name={name} detail={subtitle} />
      </button>
    )
  })
}

// The phone's door button says "Inside view" for a while, once per page load, then keeps only
// its icon.
const DOOR_NAMED_MS = 4000
let doorNamed = false

// Moves something in the area whose label is pointed at. On the shelf it's the book being read,
// which the note beside the map names, or the helmet if that book isn't there.
function Stir({ engine, area }) {
  const id = useCurrentRead()?.id ?? 'helmet'
  useEffect(() => {
    const room = engine.current
    room?.stir?.(area, id)
    return () => room?.stir?.()
  }, [engine, area, id])
  return null
}

// The room's scene: its map, each wall's controls, and the toolbar. `still` moves to the
// next view without flying.
function Stage({
  webgl, season, onBuild, dark, sky, festive, onGo, view, onOpen, onOpenProject, openProject, play, onStill,
  lit, setLit, group, browse, inside, toggleInside, highlight, previewItem, setInside, gameDay, phone, still = false, drive, tourButton, onHome,
  near, setNear,
}) {
  const football = view === 'screen' && group === 'football'
  // In-app navigation moves in from the overview; a direct visit opens on the wall.
  const entered = usePageEntered()
  // The project whose screenshots didn't load, so nothing can play.
  const [missing, setMissing] = useState(null)
  const failed = Boolean(openProject) && missing === openProject.slug
  const { host, engine, canvas, status } = useStudioRoom({
    webgl, season, onBuild, dark, sky, festive,
    startView: entered ? 'home' : openProject ? screenOf(openProject) : view,
    onStill: () => {
      setInside?.(false)
      onStill?.()
    },
    label: openProject ? failed ? `${openProject.name} on its screen in Azaan’s room` : openFacts(openProject).demo : inside
      ? 'Inside Azaan’s studio. Drag or use the left and right arrows to look around.'
      : football && drive.season ? driveLabel(drive.season)
      : 'Azaan’s room in 3D, with a screen for each project',
    focusable: inside || phone || view === 'home',
  })
  const ready = status === 'ready'
  const loading = status === 'loading'
  // Whether the scenery has stopped because the machine is too slow for it.
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (ready) return engine.current?.watch?.(setPaused)
  }, [engine, ready])

  // Not when `still` alone changes, which would undo a turn.
  const aim = useEffectEvent(() => {
    if (openProject) engine.current?.focus(screenOf(openProject), false, still)
    else engine.current?.focus(view, inside, still)
  })
  useEffect(() => {
    if (ready) aim()
    // The labels don't show until the room has loaded.
    if (view !== 'home' || inside || loading || !onHome) return
    if (ready && engine.current?.arrive) engine.current.arrive(onHome)
    else onHome()
  }, [ready, loading, view, inside, openProject, engine, onHome])
  // The notebook opens at the collection being read. If that's what the page came with (a link,
  // Back, or the other layout taking over), it's open already. Before the paint, or its cover
  // would show for a frame.
  const reading = view === 'notebook' ? group ?? 'about' : null
  const cameOpen = useRef(Boolean(reading))
  const read = useEffectEvent(() => engine.current?.read?.(reading, still || cameOpen.current))
  useLayoutEffect(() => {
    if (!ready) return
    read()
    cameOpen.current = false
  }, [ready, reading])
  useEffect(() => {
    if (ready) engine.current?.point?.(lit)
  }, [engine, ready, lit])
  // The open project's screen plays once the camera arrives (camera.js demo).
  const show = run => {
    const { slug } = openProject
    engine.current?.demo?.(openProject, run)?.then(shown => setMissing(shown === false ? slug : null))
  }
  const showOpened = useEffectEvent(() => show(play && !still))
  useEffect(() => {
    if (!ready || !openProject) return
    const room = engine.current
    showOpened()
    return () => { room.demo?.() }
  }, [engine, ready, openProject])

  useDriveOnTv(engine, { ready, showing: football, play, drive })

  useEffect(() => {
    if (ready) engine.current?.lift?.(highlight)
  }, [engine, ready, highlight])

  // The first visit to the map swings the room, then names its labels.
  const { peeking, due, skip } = usePeek('room', ready && view === 'home' && !inside, { engine, canvas })

  // Whether the visitor has turned the room since this view opened. A phone's map offers Reset
  // only then.
  const place = `${view} ${inside} ${openProject?.slug}`
  const [turnedAt, setTurnedAt] = useState(null)
  if (turnedAt && turnedAt !== place) setTurnedAt(null)
  const turned = turnedAt === place

  const [naming, setNaming] = useState(() => !doorNamed)
  // The time counts only while the door is there to be read.
  const doorShows = phone && ready && view === 'home' && !inside && !openProject
  useEffect(() => {
    if (!doorShows || due || !naming) return
    const timer = setTimeout(() => {
      doorNamed = true
      setNaming(false)
    }, DOOR_NAMED_MS)
    return () => clearTimeout(timer)
  }, [doorShows, due, naming])

  // A drag that began on a label hides them all, as one on the canvas does.
  const [turning, setTurning] = useState(false)
  const dragThrough = useDragThrough(engine, () => {
    skip()
    setTurnedAt(place)
    setTurning(true)
  }, () => setTurning(false), phone ? atEdge : undefined)

  function look(event) {
    if (openProject || !(inside || phone || view === 'home') || !ready || event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      skip()
      engine.current.turn(event.key === 'ArrowLeft' ? -1 : 1)
      setTurnedAt(place)
    }
  }

  const reduced = usePrefersReducedMotion()
  // Nothing in the room is labelled while a project fills the view.
  const shows = openProject ? 'project' : view
  const screensShow = ready && onOpenProject && (shows === 'home' || shows === 'desk')
  // After the door on a phone, before it on a computer.
  const reset = (
    <button type="button" className="model-reset" title="Reset view" aria-label="Reset view" data-idle={view === 'home' && !turned || undefined}
      onClick={event => {
        engine.current.focus(view, inside)
        // On the map the button leaves, and a keyboard's focus can't stay on it. A tap
        // moves none: iOS Safari could draw a ring round the room.
        if (view === 'home' && !inside && event.detail === 0) canvas.current.focus({ preventScroll: true })
        setTurnedAt(null)
      }}><RotateCcw /></button>
  )
  return (
    <div className="model" data-project={openProject ? '' : undefined}>
      <div className="model-stage">
        <div className="model-view" data-loading={loading || undefined} data-preview={highlight || undefined} data-peek={peeking || undefined} data-turning={turning || undefined}>
          {loading && <RoomLoading />}
          {typeof window === 'undefined' && <noscript><img className="model-poster" src="/room/studio/original.webp" alt="" /></noscript>}
          {status === 'static' && <img className="model-poster" data-dim={dark || undefined} src={`/room/studio/${season}.webp`} alt="" />}
          {/* Holds the room's canvas (placed above); its events bubble up to here. */}
          <div ref={host} className="model-canvas" data-lit={screensShow && lit || undefined} onKeyDown={look}
            onPointerDown={event => {
              if (openProject || phone && atEdge(event)) return
              skip()
              engine.current?.start(event)
            }}
            onPointerMove={event => {
              if (engine.current?.drag(event)) setTurnedAt(place)
              // The projects' screens can be pressed as well as their labels.
              if (screensShow && event.pointerType === 'mouse') setLit(event.buttons ? null : engine.current?.screenAt?.(event) ?? null)
            }}
            onPointerLeave={() => setLit?.(null)}
            onPointerUp={event => {
              const slug = screensShow && engine.current?.tapScreen?.(event)
              if (slug) return onOpenProject(getProject(slug))
              const bank = browse && engine.current?.tapBank(event)
              if (bank) browse(bank)
            }}
            onLostPointerCapture={() => engine.current?.end()} />
          {ready && !phone && near && view === 'home' && !inside && <Stir engine={engine} area={near} />}
          {setLit && <ProjectPins visible={screensShow} view={view} lit={lit} setLit={setLit} onOpen={onOpenProject} {...dragThrough} />}
          <OverviewPins visible={view === 'home'} waiting={due && status !== 'static'} phone={phone} lit={screensShow && lit} near={near} setNear={setNear} onGo={onGo} {...dragThrough} />
          {SHELF_GROUPS.filter(item => item.id !== 'keepsakes').map(({ id, label }) => (
            <button type="button" key={id} data-wall={id} className="area-pin" {...pointerOnly} {...dragThrough}
              style={{ visibility: ready && view === 'shelf' ? 'visible' : 'hidden' }}
              aria-pressed={group === id} onClick={() => browse(id)}>
              <SceneLabel small name={label} />
            </button>
          ))}
          <button type="button" data-wall="watch" className="area-pin" {...pointerOnly} {...dragThrough}
            style={{ visibility: ready && view === 'screen' && group === 'consoles' ? 'visible' : 'hidden' }}
            onClick={() => browse('movies')}><SceneLabel small name="Watch on TV" /></button>
          <button type="button" data-wall="consoles" className="area-pin" {...pointerOnly} {...dragThrough}
            style={{ visibility: ready && view === 'screen' && group !== 'consoles' ? 'visible' : 'hidden' }}
            onClick={() => browse('consoles')}><SceneLabel small name={phone ? 'See consoles' : 'All consoles'} /></button>
          {collections.notebook.map(({ id, label }) => (
            <button type="button" key={id} data-wall={'page-' + id} className="area-pin" {...pointerOnly} {...dragThrough}
              style={{ visibility: ready && view === 'notebook' && group !== id ? 'visible' : 'hidden' }}
              onClick={() => browse(id)}><SceneLabel small name={label} /></button>
          ))}
          {OBJECTS.map(item => {
            const visible = shows === item.wall && (item.wall !== 'screen' || Boolean(item.gear) === (group === 'gaming'))
            const props = {
              'data-wall': item.id,
              'aria-label': item.title,
              title: item.wall === 'shelf' ? undefined : item.title,
              style: { visibility: ready && visible ? 'visible' : 'hidden' },
            }
            return (
              <button type="button" key={item.id} {...props} className="clay-pin" aria-haspopup="dialog" {...pointerOnly} {...dragThrough}
                data-highlight={highlight === item.id ? '' : undefined}
                onPointerEnter={e => {
                  if (e.pointerType === 'mouse') previewItem?.(item)
                }}
                onPointerLeave={() => previewItem?.(null)}
                data-keepsake={item.stage.model || item.stage.type === 'plush' ? item.id : undefined}
                data-game-day={gameDay && item.team === gameDay ? '' : undefined}
                data-narrow={item.book || item.source ? '' : undefined}
                data-bank={item.gear ? undefined : item.wall === 'screen' ? 'consoles' : SHELF_GROUPS.find(group => group.matches(item) && group.id !== 'keepsakes')?.id}
                onClick={() => onOpen(item.id)}><ObjectMark id={item.id} phone={phone} /></button>
            )
          })}
          {highlight && view === 'shelf' && (
            <span className="shelf-caption" aria-hidden="true">{objectById(highlight).title}</span>
          )}
        </div>
      </div>
      <div className="model-toolbar" style={{ visibility: ready ? 'visible' : 'hidden' }}>
        {openProject ? (failed || !reduced) && (
          <button type="button" className="model-detail model-replay" onClick={() => show(true)}><RotateCcw /> {failed ? 'Demo didn’t load. Retry' : 'Replay'}</button>
        ) : <>
        <button type="button" title="Turn left" aria-label="Turn left" onClick={() => { skip(); engine.current.turn(-1) }}><ChevronLeft /></button>
        <span>{inside ? 'Drag to look' : 'Drag to rotate'}</span>
        <button type="button" title="Turn right" aria-label="Turn right" onClick={() => { skip(); engine.current.turn(1) }}><ChevronRight /></button>
        <i />
        {!phone && reset}
        {(!phone || view === 'home') && (
          <button type="button" data-tour={ready ? 'inside' : undefined} className="model-detail enter-room"
            onClick={() => { skip(); toggleInside() }}>
            {inside ? <LogOut /> : <DoorOpen />}
            {phone ? <b data-shown={inside || naming || undefined}>{inside ? 'Outside view' : 'Inside view'}</b> : <b>{inside ? 'Exit room' : 'Enter room'}</b>}
          </button>
        )}
        </>}
        {phone && reset}
        {/* Before the scene is ready too, like the secrets below. */}
        {phone && view === 'home' && (
          <button type="button" ref={tourButton} className="model-detail tour-button" style={{ visibility: 'visible' }} title="Show me around" aria-label="Show me around"
            onClick={() => window.dispatchEvent(new Event('room-tour'))}><CircleQuestionMark /></button>
        )}
        {ready && (!phone || view === 'home') && <LookMenu paused={paused} waiting={due} warm={id => engine.current?.warm?.(id)} />}
        {/* Shown before the scene is ready too, so it works with the static fallback. */}
        {!phone && <div className="secrets-slot" style={{ visibility: 'visible' }} data-tour="secrets"><SecretsHud placement="toolbar" /></div>}
      </div>
    </div>
  )
}

export function RoomOverview({ onOpen, onNavigate }) {
  const [location, setLocation] = useState(collectionLocation)
  const { view } = location
  const group = location.group ?? collections[view]?.[0]?.id
  const [highlight, setHighlight] = useState(null)
  // The project being pointed at, in the list or in the room.
  const [lit, setLit] = useState(null)
  // The area whose label is being pointed at.
  const [near, setNear] = useState(null)
  const [entered, setInside] = useState(false)
  const game = useGameDay()
  const gameDay = game?.status === 'complete' ? undefined : game?.team
  const opened = useRoomProject(location, setLocation)
  const { drive, football, onStill } = useSeasonDrive()
  // A project is always seen from outside, beside its panel. Closing it goes back in.
  const inside = entered && !opened.project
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
      if (goingHome) {
        goingHome = false
        return
      }
      if (document.querySelector('dialog[open]')) return
      requestAnimationFrame(() => {
        // Closing a project has already put the focus back on its row (useRoomProject.js).
        if (document.querySelector('dialog[open]') || document.activeElement?.dataset.project) return
        overview.current?.querySelector('.room-project h2, .shelf-filters [aria-pressed=true], .room-directory a, .clay-selection h2')?.focus({ preventScroll: true })
      })
    }
    // The Home link (App.jsx): the whole room, from its top. The focus stays on the link.
    let goingHome = false
    const leave = () => {
      goingHome = Boolean(window.location.hash) // then a hashchange follows
      setInside(false)
      document.getElementById('main')?.scrollTo?.(0, 0)
    }
    followLink()
    window.addEventListener('hashchange', navigate)
    window.addEventListener('room-home', leave)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('room-home', leave)
    }
  }, [])

  function openProject(next) {
    setLit(null)
    opened.open(next)
    // The list may have been scrolled past the scene. Once the project is on the page: before
    // that, a short window stopped too far down.
    requestAnimationFrame(() => overview.current?.scrollIntoView?.({ block: 'start' }))
  }
  const projectProps = {
    openProject: opened.project, onOpenProject: opened.open && openProject, lit, setLit,
  }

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
    setLocation({ view: id, group: section, play: true })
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
    left.current = id === 'home' && !focusTarget ? view : null
    changeArea(id)
    requestAnimationFrame(() => {
      // The close-up can be taller than the overview on a short laptop.
      overview.current?.scrollIntoView?.({ block: 'start' })
      const target = focusTarget ?? (id !== 'home' && '.clay-tabs [aria-pressed=true]')
      if (target) overview.current?.querySelector(target)?.focus({ preventScroll: true })
    })
  }
  // Back on the map, the focus goes to the label of the area just left, once the camera is there.
  // Not if the visitor has moved it meanwhile.
  const left = useRef(null)
  const onHome = useCallback(() => {
    const from = left.current
    left.current = null
    if (!from) return
    // The labels fade in, and until that has begun they can't take it.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return
      const label = overview.current?.querySelector(`.wall-label[data-wall="${from}"]`)
      label?.focus({ preventScroll: true })
      // A label can be out of sight, when the room is turned.
      if (document.activeElement !== label) overview.current?.querySelector('.room-directory a')?.focus({ preventScroll: true })
    }))
  }, [])
  return (
    <div className="clay-overview" ref={overview} data-focus={view} data-inside={inside || undefined}
      onKeyDown={e => {
        if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
        if (opened.project) opened.close()
        else if (inside) toggleInside()
      }}>
      <StudioScene onNavigate={onNavigate} inside={inside} setInside={setInside} gameDay={gameDay} toggleInside={toggleInside} highlight={highlight} previewItem={previewItem}
        view={view} group={group} browse={browse} onGo={select} onHome={onHome} near={near} setNear={setNear} onOpen={onOpen} play={opened.play} drive={drive} onStill={() => { opened.onStill(); onStill() }} {...projectProps} />
      <ClayCollection inside={inside} near={near} highlight={highlight} setHighlight={setHighlight}
        view={view} group={group} expandMovies={location.expandMovies} browse={browse} select={select} onOpen={onOpen} onNavigate={onNavigate} football={football}
        onCloseProject={opened.close} {...projectProps} />
    </div>
  )
}
