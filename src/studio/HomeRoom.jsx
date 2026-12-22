import { useEffect, useState } from 'react'
import RoomLoading from './RoomLoading'
import SeasonalStudio from './SeasonalStudio'
import useStudioRoom, { skipPeek, usePeek } from './useStudioRoom'

// NotchRouter shows what it does before anyone clicks: once the room has turned (usePeek),
// the MacBook opens, a request pops up over it, then shrinks to a dot. The dot, or pointing at
// NotchRouter's card, brings it back. Milliseconds from the room being ready; the request is up
// for under five seconds (WCAG 2.2.2). It plays once per page load.
const CUES = [['lid', 2300], ['asking', 3300], ['dot', 8000]]
const played = new Set()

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
// left monitor. `still` moves there without flying. `onStill` says there's no 3D, so there's nothing to fly to.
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
  const [near, setNear] = useState(false)
  const mac = view === 'laptop' ? 'open' : view || phase === 'waiting' ? 'shut' : 'idle'
  const ping = mac !== 'idle' || phase === 'lid' ? 'off' : phase === 'asking' || near || pointing ? 'open' : 'dot'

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
      {/* A pointer shortcut: NotchRouter's card does the same. The camera places it. */}
      <button type="button" className="home-ping" data-wall="laptop" data-state={ping} tabIndex={-1} aria-hidden="true"
        onClick={onAsk}
        onPointerEnter={event => { if (event.pointerType === 'mouse') setNear(true) }}
        onPointerLeave={() => setNear(false)}>
        <span><i /><b>Needs review<small>Claude Code</small></b></span>
      </button>
    </div>
  )
}
