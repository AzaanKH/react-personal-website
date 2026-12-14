import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Pause, Play, RotateCcw, RotateCw, Scan } from 'lucide-react'
import { findSecret } from '../../../lib/roomSecrets'

const TURN = Math.PI / 4

// A 3D object you can drag around. three.js and the viewer load only when this mounts.
// The viewer loads a glTF asset or builds the named scene in code.
export default function ModelStage({ stage, pose, onUnavailable }) {
  const canvasRef = useRef(null)
  const viewerRef = useRef(null)
  const reducedMotion = useReducedMotion()
  const [status, setStatus] = useState('loading')
  const [exploded, setExploded] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [standVisible, setStandVisible] = useState(null)
  const isPc = stage.type === 'pc'

  useEffect(() => {
    let cancelled = false
    const canvas = canvasRef.current
    function unavailable() {
      if (cancelled) return
      if (onUnavailable) onUnavailable()
      else setStatus('error')
    }
    if (onUnavailable) canvas.addEventListener('webglcontextlost', unavailable)
    import('./viewer.js')
      .then(({ createViewer }) => {
        if (cancelled) return
        const viewer = createViewer(canvas, {
          src: stage.src,
          pose,
          scene: stage.type === 'model' ? undefined : stage.type,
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
      canvas.removeEventListener('webglcontextlost', unavailable)
      viewerRef.current?.dispose()
      viewerRef.current = null
    }
  }, [stage.src, stage.glow, stage.type, reducedMotion, pose, onUnavailable])

  const toggleExploded = () => {
    const next = !exploded
    setExploded(next)
    viewerRef.current?.setExploded(next)
  }

  return (
    <div className="room-stage room-stage--model" data-model={stage.type}>
      <canvas
        ref={canvasRef}
        className="room-stage-canvas"
        role="img"
        aria-label={`${stage.label}. Drag to turn it around.`}
        data-status={status}
      />
      {status === 'loading' && <p className="room-stage-note" aria-hidden="true">Loading…</p>}
      {status === 'error' && (stage.thumbnail
        ? <img src={stage.thumbnail} alt={stage.label} className="absolute inset-0 m-auto max-h-full" />
        : <p className="room-stage-note">The 3D view couldn’t load in this browser.</p>)}
      {pose && status === 'ready' && (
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
            <Scan size={18} />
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
      {status !== 'error' && (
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
