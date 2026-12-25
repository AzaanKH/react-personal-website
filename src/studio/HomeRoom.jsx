import { useEffect, useState } from 'react'
import { loadPicture } from './pictures'
import RoomLoading from './RoomLoading'
import SceneLabel from './SceneLabel'
import SeasonalStudio from './SeasonalStudio'
import useStudioRoom, { useDragThrough, usePeek } from './useStudioRoom'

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
    brief: true,
  })
  const ready = status === 'ready'
  const { peeking, skip } = usePeek('home', ready && !view, { engine, canvas })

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
  const dragThrough = useDragThrough(engine, skip)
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
  // The second is only for the demo, so it waits until someone goes for the Draft Assistant,
  // or until everything else has settled.
  const [wanted, setWanted] = useState(false)
  if (!wanted && (settled || view === 'monitor' || named === 'monitor')) setWanted(true)
  const [drafted, setDrafted] = useState(false)
  useEffect(() => {
    if (!ready) return
    let gone = false
    loadPicture(first).then(assistant => {
      if (!gone && assistant) engine.current?.draft?.(assistant)
    })
    return () => { gone = true }
  }, [engine, ready, first])
  useEffect(() => {
    if (!ready || !wanted) return
    let gone = false
    Promise.all([loadPicture(first), loadPicture(second)]).then(([assistant, compare]) => {
      if (gone || !assistant) return
      engine.current?.draft?.(assistant, compare)
      setDrafted(true)
    })
    return () => { gone = true }
  }, [engine, ready, wanted, first, second])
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
          skip()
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
          {...dragThrough}
          onPointerEnter={event => { if (event.pointerType === 'mouse') setNear(wall) }}
          onPointerLeave={() => setNear(null)}>
          <SceneLabel name={label} detail={from} />
        </button>
      ))}
    </div>
  )
}
