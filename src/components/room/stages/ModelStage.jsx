import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { RotateCcw, RotateCw } from 'lucide-react'
import { findSecret } from '../../../lib/roomSecrets'

const TURN = Math.PI / 4

// A 3D object you can drag around. three.js and the viewer load only when this mounts.
// `stage` is a room.js stage of type 'model' or 'pc'.
export default function ModelStage({ stage }) {
  const canvasRef = useRef(null)
  const viewerRef = useRef(null)
  const reducedMotion = useReducedMotion()
  const [status, setStatus] = useState('loading')
  const [exploded, setExploded] = useState(false)
  const isPc = stage.type === 'pc'

  useEffect(() => {
    let cancelled = false
    import('./viewer.js')
      .then(({ createViewer }) => {
        if (cancelled) return
        const viewer = createViewer(canvasRef.current, {
          src: stage.src,
          scene: isPc ? 'pc' : undefined,
          glow: stage.glow,
          reducedMotion: Boolean(reducedMotion),
          onSpin: () => findSecret('spin'),
        })
        viewerRef.current = viewer
        viewer.ready.then(
          () => !cancelled && setStatus('ready'),
          () => !cancelled && setStatus('error'),
        )
      })
      // No WebGL, or the chunk failed to load.
      .catch(() => !cancelled && setStatus('error'))
    return () => {
      cancelled = true
      viewerRef.current?.dispose()
      viewerRef.current = null
    }
  }, [stage.src, stage.glow, isPc, reducedMotion])

  const toggleExploded = () => {
    const next = !exploded
    setExploded(next)
    viewerRef.current?.setExploded(next)
  }

  return (
    <div className="room-stage room-stage--model">
      <canvas
        ref={canvasRef}
        className="room-stage-canvas"
        role="img"
        aria-label={`${stage.label}. Drag to turn it around.`}
        data-status={status}
      />
      {status === 'loading' && <p className="room-stage-note" aria-hidden="true">Loading…</p>}
      {status === 'error' && <p className="room-stage-note">The 3D view couldn’t load in this browser.</p>}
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
