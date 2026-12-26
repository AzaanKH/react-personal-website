import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Pause, Play, RotateCcw, RotateCw, Undo2 } from 'lucide-react'
import { findSecret } from '../../../lib/roomSecrets'

const TURN = Math.PI / 4

// A 3D object you can drag around. three.js and the viewer load only when this mounts.
// The viewer loads a glTF asset or builds the named scene in code.
export default function ModelStage({ stage, pose, onUnavailable, children }) {
  const hostRef = useRef(null)
  const viewerRef = useRef(null)
  const reducedMotion = useReducedMotion()
  const [status, setStatus] = useState('loading')
  const [exploded, setExploded] = useState(false)
  const [spinning, setSpinning] = useState(!pose && !reducedMotion)
  const [standVisible, setStandVisible] = useState(null)
  const isPc = stage.type === 'pc'

  useEffect(() => {
    let cancelled = false
    const host = hostRef.current
    function unavailable() {
      if (cancelled) return
      if (onUnavailable) onUnavailable()
      else setStatus('error')
    }
    // It doesn't bubble, so catch it on the way down to the viewer's canvas.
    if (onUnavailable) host.addEventListener('webglcontextlost', unavailable, true)
    import('./viewer.js')
      .then(({ createViewer }) => {
        if (cancelled) return
        const viewer = createViewer(host, {
          src: stage.src,
          pose,
          scene: stage.type === 'model' ? undefined : stage.scene ?? stage.type,
          glow: stage.glow,
          reducedMotion: Boolean(reducedMotion),
          onSpin: () => findSecret('spin'),
        })
        viewerRef.current = viewer
        viewer.ready.then(
          () => {
            if (cancelled) return
            setStandVisible(viewer.hasStand ? true : null)
            setStatus('ready')
          },
          unavailable,
        )
      })
      // No WebGL, or the chunk failed to load.
      .catch(unavailable)
    return () => {
      cancelled = true
      host.removeEventListener('webglcontextlost', unavailable, true)
      viewerRef.current?.dispose()
      viewerRef.current = null
    }
  }, [stage.src, stage.glow, stage.type, stage.scene, reducedMotion, pose, onUnavailable])

  const toggleExploded = () => {
    const next = !exploded
    setExploded(next)
    viewerRef.current?.setExploded(next)
  }

  return (
    <div className="room-stage room-stage--model" data-model={stage.type}>
      {/* The viewer puts its canvas in here: it outlives the card, so it isn't React's. */}
      <div
        ref={hostRef}
        className="room-stage-canvas"
        role="img"
        aria-label={`${stage.label}. Drag to turn it around.`}
        data-status={status}
      />
      {status === 'loading' && children}
      {status === 'error' && <p className="room-stage-note">The 3D view couldn’t load in this browser.</p>}
      {(pose || stage.type === 'plush') && status === 'ready' && (
        <div className="room-spin-controls">
          <button type="button" className="room-chip" title={spinning ? 'Pause rotation' : 'Start rotation'} aria-label={spinning ? 'Pause rotation' : 'Start rotation'}
            onClick={() => {
              viewerRef.current.setSpinning(!spinning)
              setSpinning(!spinning)
            }}>
            {spinning ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button type="button" className="room-chip" title="Reset angle" aria-label="Reset angle" onClick={() => {
            viewerRef.current.resetPose()
            setSpinning(false)
          }}>
            <Undo2 size={18} aria-hidden="true" />
          </button>
          {standVisible !== null && (
            <button type="button" className="room-chip room-stand" aria-pressed={standVisible} onClick={() => {
              viewerRef.current.setStandVisible(!standVisible)
              setStandVisible(!standVisible)
            }}>
              <span aria-hidden="true" />Stand
            </button>
          )}
        </div>
      )}
      {status === 'ready' && (
        <div className="room-stage-controls">
          <button type="button" className="room-chip" aria-label="Turn left" onClick={() => viewerRef.current?.rotateBy(-TURN)}>
            <RotateCcw size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <span className="room-stage-hint" aria-hidden="true">Drag to turn</span>
          <button type="button" className="room-chip" aria-label="Turn right" onClick={() => viewerRef.current?.rotateBy(TURN)}>
            <RotateCw size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
          {isPc && (
            <button type="button" className="room-chip" aria-pressed={exploded} onClick={toggleExploded}>
              {exploded ? 'Put it back' : 'Pull it apart'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
