import { useEffect, useRef, useState } from 'react'
import RoomLoading from './RoomLoading'
import SeasonalStudio from './SeasonalStudio'
import useStudioRoom, { skipPeek, usePeek } from './useStudioRoom'

// NotchRouter shows what it does before anyone clicks: once the room has turned (usePeek),
// the MacBook opens, a request pops up over it, then shrinks to a dot. Milliseconds from the
// room being ready; the request is up for under five seconds (WCAG 2.2.2). It plays once per
// page load.
const CUES = [['lid', 2300], ['asking', 3300], ['dot', 8000]]
const played = new Set()

// Where each project is in the room. Both are the same dot, and pointing at it or at the
// project's card opens its label. Only the MacBook's opens by itself, so one thing asks for
// attention at a time.
const MARKERS = [
  { wall: 'monitor', label: 'Compare top 4', from: 'Draft Assistant' },
  { wall: 'laptop', label: 'Needs review', from: 'Claude Code' },
]

// Loaded once, after the room is up, and shared between visits to Home.
const pictures = new Map()
function loadPicture(src) {
  if (!pictures.has(src)) {
    pictures.set(src, new Promise(resolve => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => {
        pictures.delete(src)
        resolve(null)
      }
      image.src = src
    }))
  }
  return pictures.get(src)
}

// The room on Home. `view` is the project being looked at ('monitor' or 'laptop'), or
// undefined for the whole room. `screens` are the Draft Assistant's two screenshots, for the
// left monitor. `pointing` is the view whose card the mouse is on, and `onAsk(view)` opens
// one from its dot. `still` moves there without flying. `onStill` says there's no 3D, so there's nothing to fly to.
export default function HomeRoom(props) {
  return (
    <SeasonalStudio view="home">
      {(scene, mode) => <Scene key={mode} {...scene} {...props} />}
    </SeasonalStudio>
  )
}

function Scene({ webgl, season, onBuild, dark, sky, festive, view, screens, pointing, still, onStill, onAsk }) {
  const { host, engine, canvas, status, reused } = useStudioRoom({
    webgl, season, onBuild, dark, sky, festive, onStill,
    startView: view ?? 'home',
    label: 'Azaan’s desk and gaming setup in 3D',
  })
  const ready = status === 'ready'
  const peeking = usePeek('home', ready && !view, { engine, canvas })

  const [phase, setPhase] = useState(played.has('notch') ? 'dot' : 'waiting')
  if (view && phase !== 'dot') setPhase('dot')
  const settled = phase === 'dot'
  useEffect(() => {
    if (!ready) return
    if (settled) {
      played.add('notch')
      return
    }
    const timers = CUES.map(([cue, ms]) => setTimeout(() => setPhase(cue), ms))
    return () => timers.forEach(clearTimeout)
  }, [ready, settled])
  const [near, setNear] = useState(null)
  // A press on a dot. Once it moves it's a drag, which the room takes over: the pointer
  // goes to the canvas, so letting go doesn't click the dot.
  const pressed = useRef(null)
  const dragFromDot = event => {
    const down = pressed.current
    if (!down || Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 6) return
    pressed.current = null
    skipPeek('home')
    engine.current?.start(down)
  }
  const mac = view === 'laptop' ? 'open' : view || phase === 'waiting' ? 'shut' : 'idle'
  const asking = phase === 'asking'
  const named = near ?? pointing ?? (asking ? 'laptop' : null)
  const marker = wall => {
    if (mac !== 'idle' || phase === 'lid') return 'off'
    if (named === wall) return 'open'
    // The request opens over the monitor, so its dot waits.
    return asking && named === 'laptop' ? 'off' : 'dot'
  }

  useEffect(() => {
    if (ready) engine.current?.focus(view ?? 'home', false, still)
  }, [engine, ready, view, still])
  // A room arriving from another page has its lid up already, rather than opening it again.
  const [arriving, setArriving] = useState(reused)
  useEffect(() => {
    if (!ready) return
    engine.current?.mac?.(mac, arriving || still)
    if (arriving) queueMicrotask(() => setArriving(false))
  }, [engine, ready, mac, arriving, still])
  const [first, second] = screens
  const [drafted, setDrafted] = useState(false)
  useEffect(() => {
    if (!ready) return
    let gone = false
    Promise.all([loadPicture(first), loadPicture(second)]).then(([assistant, compare]) => {
      if (gone || !assistant) return
      engine.current?.draft?.(assistant, compare)
      setDrafted(true)
    })
    return () => { gone = true }
  }, [engine, ready, first, second])
  useEffect(() => {
    if (drafted) engine.current?.play?.(view === 'monitor')
  }, [engine, drafted, view])

  return (
    <div className="model-view" data-loading={status === 'loading' || undefined} data-peek={peeking || undefined}>
      {status === 'loading' && <RoomLoading />}
      {typeof window === 'undefined' && <noscript><img className="model-poster" src="/room/studio/original.webp" alt="" /></noscript>}
      {status === 'static' && <img className="model-poster" data-dim={dark || undefined} src={`/room/studio/${season}.webp`} alt="" />}
      {/* Holds the room's canvas (useStudioRoom.js); its events bubble up to here. */}
      <div ref={host} className="model-canvas"
        onPointerDown={event => {
          if (view) return
          skipPeek('home')
          engine.current?.start(event)
        }}
        onPointerMove={event => engine.current?.drag(event)}
        onLostPointerCapture={() => engine.current?.end()} />
      {/* Pointer shortcuts: the projects' cards do the same. The camera places them. */}
      {MARKERS.map(({ wall, label, from }) => (
        <button type="button" key={wall} className="home-ping" data-wall={wall} data-state={marker(wall)} tabIndex={-1} aria-hidden="true"
          onClick={() => {
            setNear(null)
            onAsk(wall)
          }}
          onPointerDown={event => { pressed.current = event }}
          onPointerMove={dragFromDot}
          onPointerUp={() => { pressed.current = null }}
          onPointerCancel={() => { pressed.current = null }}
          onPointerEnter={event => { if (event.pointerType === 'mouse') setNear(wall) }}
          onPointerLeave={() => setNear(null)}>
          <span><i /><b>{label}<small>{from}</small></b></span>
        </button>
      ))}
    </div>
  )
}
