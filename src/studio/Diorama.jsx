import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { DoorOpen, LogOut, ChevronLeft, ChevronRight, Gamepad2, Headphones, Keyboard, Maximize2, PcCase, Plus, RotateCcw } from 'lucide-react'
import useGameDay from '../lib/gameDay'
import { usePageEntered } from '../lib/pageEntered'
import SecretsHud from '../components/room/SecretsHud'
import LookMenu from './LookMenu'
import RoomLoading from './RoomLoading'
import SceneLabel from './SceneLabel'
import SeasonalStudio from './SeasonalStudio'
import { prefetchSleeper } from '../hooks/useSleeper'
import ClayCollection from './ClayCollection'
import { collections, collectionHash, collectionLocation } from './collections'
import { OBJECTS, SHELF_GROUPS, WALLS, objectById } from '../data/room'
import { openFacts, projects } from '../data/projects'
import { usePrefersReducedMotion } from '../lib/motion'
import { loadPicture } from './pictures'
import useRoomProject from './useRoomProject'
import useSeasonDrive, { driveLabel, useDriveOnTv } from './useSeasonDrive'
import useStudioRoom, { useDragThrough, usePeek } from './useStudioRoom'

// Where a project's screen is on the desk (framing.js).
const screenOf = ({ slug }) => slug === 'notchrouter' ? 'macbook' : 'monitor'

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

const deskIcons = { headset: Headphones, controller: Gamepad2, keyboard: Keyboard, pc: PcCase }
const keepsakeLabels = { 'minion-duo': 'Duo', minions: 'Trio', cap: 'Cap', helmet: 'Halo' }

function ObjectMark({ id, phone }) {
  if (phone && keepsakeLabels[id]) return <span className="keepsake-label">{keepsakeLabels[id]}</span>
  const Icon = deskIcons[id] ?? Plus
  return <Icon size={16} aria-hidden="true" />
}

// The map's four labels. They're dots until the room has swung (`waiting`), then their names
// pop out. Pointing at one, or at its row in the list (`pointing`), opens it, one at a time.
function OverviewPins({ visible, waiting, pointing, onGo, ...dragThrough }) {
  const [near, setNear] = useState(null)
  const open = near ?? pointing
  return WALLS.map(({ id, name, hint }) => (
    <button type="button" key={id} className="area-pin wall-label" data-wall={id} {...pointerOnly} {...dragThrough}
      data-state={!visible ? 'off' : open === id ? 'open' : waiting ? 'dot' : 'name'}
      onClick={() => {
        setNear(null)
        onGo(id)
      }}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setNear(id) }}
      onPointerLeave={() => setNear(null)}
      style={{ visibility: visible ? 'visible' : 'hidden' }}>
      <SceneLabel small name={name} />
      <SceneLabel name={name} detail={hint} />
    </button>
  ))
}

// The Room's scene: its map, each wall's controls, and the toolbar. `still` moves to the
// next view without flying.
function Stage({
  webgl, season, onBuild, dark, sky, festive, onGo, view, onOpen, selected, onOpenProject, openProject, play, onStill,
  group, browse, inside, toggleInside, highlight, previewItem, pointing, setInside, gameDay, phone, still = false, drive,
}) {
  const football = view === 'screen' && group === 'football'
  // In-app navigation moves in from the overview; a direct visit opens on the wall.
  const entered = usePageEntered()
  // Whether the open project's screenshots didn't load, so nothing can play.
  const [failed, setFailed] = useState(false)
  const { host, engine, canvas, status } = useStudioRoom({
    webgl, season, onBuild, dark, sky, festive,
    startView: entered ? 'home' : openProject ? screenOf(openProject) : view,
    onStill: () => {
      setInside?.(false)
      onStill?.()
    },
    label: openProject ? failed ? `${openProject.name} on the desk’s monitor` : openFacts(openProject).demo : inside
      ? 'Inside Azaan’s studio. Drag or use the left and right arrows to look around.'
      : football && drive.season ? driveLabel(drive.season)
      : 'Azaan’s desk and gaming setup in 3D',
    focusable: inside || phone,
  })
  const ready = status === 'ready'
  const loading = status === 'loading'
  const project = view === 'desk' ? selected : undefined

  // Not when `still` alone changes, which would undo a turn.
  const aim = useEffectEvent(() => {
    if (openProject) engine.current?.focus(screenOf(openProject), false, still)
    else engine.current?.focus(view, inside, still)
  })
  useEffect(() => {
    if (ready) aim()
  }, [ready, view, inside, openProject])
  useEffect(() => {
    if (ready) engine.current?.project(project)
  }, [engine, ready, project])
  // The open project's screen plays once the camera arrives (camera.js demo).
  const [assistant, compare] = view === 'desk' && project?.featured?.screens || []
  // Only the latest request counts: its pictures can arrive after another project has opened.
  const request = useRef(0)
  async function show(run) {
    const id = request.current += 1
    const wanted = [assistant, compare].filter(Boolean)
    const pictures = await Promise.all(wanted.map(loadPicture))
    if (id !== request.current) return
    setFailed(pictures.some(picture => !picture))
    engine.current?.demo?.(openProject, run, ...pictures)
  }
  const showOpened = useEffectEvent(() => show(play && !still))
  useEffect(() => {
    if (!ready || !openProject) return
    const room = engine.current
    showOpened()
    return () => {
      request.current += 1
      room.demo?.()
    }
  }, [engine, ready, openProject])
  // Fetched as the desk opens, so the Draft Assistant is on the screen by the time it plays.
  useEffect(() => {
    for (const src of [assistant, compare]) if (ready && src) loadPicture(src)
  }, [ready, assistant, compare])

  useDriveOnTv(engine, { ready, showing: football, play, drive })
  // For a visitor who stays at the TV, the score is asked for before they open football. By then
  // the camera has landed too.
  useEffect(() => {
    if (loading || view !== 'screen' || football) return
    const timer = setTimeout(prefetchSleeper, 1500)
    return () => clearTimeout(timer)
  }, [loading, view, football])

  useEffect(() => {
    if (ready) engine.current?.lift?.(highlight)
  }, [engine, ready, highlight])

  // The first visit to the map swings the room, then names its labels.
  const { peeking, due, skip } = usePeek('room', ready && view === 'home' && !inside, { engine, canvas })

  // A drag that began on a label hides them all, as one on the canvas does.
  const [turning, setTurning] = useState(false)
  const dragThrough = useDragThrough(engine, () => {
    skip()
    setTurning(true)
  }, () => setTurning(false), phone ? atEdge : undefined)

  function look(event) {
    if (openProject || !(inside || phone) || !ready || event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      engine.current.turn(event.key === 'ArrowLeft' ? -1 : 1)
    }
  }

  const reduced = usePrefersReducedMotion()
  // Nothing on the desk is labelled while a project fills the view.
  const near = openProject ? 'project' : view
  return (
    <div className="model" data-project={openProject ? '' : undefined}>
      <div className="model-stage">
        <div className="model-view" data-loading={loading || undefined} data-preview={highlight || undefined} data-peek={peeking || undefined} data-turning={turning || undefined} data-tour={phone && view === 'home' ? 'walls' : undefined}>
          {loading && <RoomLoading />}
          {typeof window === 'undefined' && <noscript><img className="model-poster" src="/room/studio/original.webp" alt="" /></noscript>}
          {status === 'static' && <img className="model-poster" data-dim={dark || undefined} src={`/room/studio/${season}.webp`} alt="" />}
          {/* Holds the room's canvas (placed above); its events bubble up to here. */}
          <div ref={host} className="model-canvas" onKeyDown={look}
            onPointerDown={event => {
              if (openProject || phone && atEdge(event)) return
              skip()
              engine.current?.start(event)
            }}
            onPointerMove={event => engine.current?.drag(event)}
            onPointerUp={event => {
              const bank = browse && engine.current?.tapBank(event)
              if (bank) browse(bank)
            }}
            onLostPointerCapture={() => engine.current?.end()} />
          <button type="button" className="clay-pin monitor-link" data-wall="projects" {...pointerOnly} {...dragThrough}
            title={project && `Open ${project.name}`} onClick={() => onOpenProject(project)}
            style={{ visibility: ready && near === 'desk' && project && onOpenProject && (!phone || group === 'projects') ? 'visible' : 'hidden' }}>
            <Maximize2 size={16} />
          </button>
          <OverviewPins visible={view === 'home'} waiting={due && status !== 'static'} pointing={pointing} onGo={onGo} {...dragThrough} />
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
          {OBJECTS.map(item => {
            const visible = near === item.wall && group !== 'projects'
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
                data-bank={item.wall === 'screen' ? 'consoles' : SHELF_GROUPS.find(group => group.matches(item) && group.id !== 'keepsakes')?.id}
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
        <button type="button" className="model-reset" title="Reset view" aria-label="Reset view" onClick={() => engine.current.focus(view, inside)}><RotateCcw /></button>
        {(!phone || view === 'home') && (
          <button type="button" data-tour={ready ? 'inside' : undefined} className="model-detail enter-room"
            onClick={() => { skip(); toggleInside() }}>
            {inside ? <LogOut /> : <DoorOpen />}{phone ? (inside ? 'Outside view' : 'Inside view') : (inside ? 'Exit room' : 'Enter room')}
          </button>
        )}
        </>}
        {ready && (!phone || view === 'home') && <LookMenu />}
        {/* Shown before the scene is ready too, so it works with the static fallback. */}
        {!phone && <div className="secrets-slot" style={{ visibility: 'visible' }} data-tour="secrets"><SecretsHud placement="toolbar" /></div>}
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
  // The wall whose row in the list the mouse is on.
  const [pointing, setPointing] = useState(null)
  const [entered, setInside] = useState(false)
  const game = useGameDay()
  const gameDay = game?.status === 'complete' ? undefined : game?.team
  const opened = useRoomProject(location, setLocation)
  const { drive, football, onStill } = useSeasonDrive()
  // A project is always seen from outside, beside its panel. Closing it goes back in.
  const inside = entered && !opened.project
  // The project on the monitor and marked in the list. One that opens stays so once it closes,
  // however it was opened: from its row, a link, or Back.
  const [project, setProject] = useState(opened.project ?? projects[0])
  if (opened.project && opened.project !== project) setProject(opened.project)
  const overview = useRef(null)
  useEffect(() => {
    function followLink() {
      const next = collectionLocation()
      setLocation(next)
      setHighlight(null)
      setPointing(null)
      if (next.view === 'home') setInside(false)
      else overview.current?.scrollIntoView?.({ block: 'start' })
    }
    function navigate() {
      followLink()
      if (document.querySelector('dialog[open]')) return
      requestAnimationFrame(() => {
        // Closing a project has already put the focus back on its row (useRoomProject.js).
        if (document.querySelector('dialog[open]') || document.activeElement?.dataset.project) return
        overview.current?.querySelector('.room-project h2, .shelf-filters [aria-pressed=true], .clay-directory a, .clay-selection h2')?.focus({ preventScroll: true })
      })
    }
    followLink()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  function openProject(next) {
    opened.open(next)
    // The list may have been scrolled past the scene.
    overview.current?.scrollIntoView?.({ block: 'start' })
  }
  const projectProps = {
    openProject: opened.project, onOpenProject: opened.open && openProject,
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
    setPointing(null)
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
        if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
        if (opened.project) opened.close()
        else if (inside) toggleInside()
      }}>
      <StudioScene inside={inside} setInside={setInside} gameDay={gameDay} toggleInside={toggleInside} highlight={highlight} previewItem={previewItem} pointing={pointing}
        view={view} group={group} browse={browse} onGo={select} onOpen={onOpen} selected={project} play={opened.play} drive={drive} onStill={() => { opened.onStill(); onStill() }} {...projectProps} />
      <ClayCollection inside={inside} highlight={highlight} setHighlight={setHighlight} setPointing={setPointing}
        view={view} group={group} expandMovies={location.expandMovies} browse={browse} select={select} onOpen={onOpen} onNavigate={onNavigate} football={football}
        project={project} preview={setProject} onCloseProject={opened.close} {...projectProps} />
    </div>
  )
}
