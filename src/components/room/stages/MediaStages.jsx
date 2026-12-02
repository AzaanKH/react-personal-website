import { useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { findSecret } from '../../../lib/roomSecrets'

// Azaan's own photos of an object (the helmet), one view at a time. Drag or swipe
// sideways, use the arrows, or pick a dot.
export function PhotoStage({ stage }) {
  const [index, setIndex] = useState(0)
  const drag = useRef(null)
  const { views } = stage
  const view = views[index]
  const go = (step) => setIndex((current) => (current + step + views.length) % views.length)

  const onPointerDown = (event) => {
    if (event.button !== 0) return
    drag.current = { x: event.clientX, id: event.pointerId }
  }
  const onPointerUp = (event) => {
    const start = drag.current
    drag.current = null
    if (!start || start.id !== event.pointerId) return
    const dx = event.clientX - start.x
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
  }

  return (
    <div className="room-stage room-stage--photos">
      <div
        className="room-photo-frame"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { drag.current = null }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') go(1)
          if (event.key === 'ArrowLeft') go(-1)
        }}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label={`${stage.label}. Use the arrow keys to turn it.`}
      >
        <picture>
          <source type="image/avif" srcSet={`${view.base}-640.avif 640w, ${view.base}-1080.avif 1080w`} sizes="(min-width: 768px) 420px, 90vw" />
          <source type="image/webp" srcSet={`${view.base}-640.webp 640w, ${view.base}-1080.webp 1080w`} sizes="(min-width: 768px) 420px, 90vw" />
          <img src={`${view.base}-640.webp`} alt={`${stage.label}: ${view.label}`} width="640" height="800" draggable="false" />
        </picture>
      </div>
      <div className="room-stage-controls">
        <button type="button" className="room-chip" aria-label="Previous view" onClick={() => go(-1)}>
          <ChevronLeft size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <div className="room-dots">
          {views.map((item, i) => (
            <button
              key={item.id}
              type="button"
              className="room-dot"
              aria-label={item.label}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
        <button type="button" className="room-chip" aria-label="Next view" onClick={() => go(1)}>
          <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

// A short looping screen recording. Reduced motion gets the poster and play controls.
export function ClipStage({ stage }) {
  const reducedMotion = useReducedMotion()
  return (
    <div className="room-stage room-stage--clip">
      <video
        className="room-clip"
        src={stage.src}
        poster={stage.poster}
        muted
        loop
        playsInline
        autoPlay={!reducedMotion}
        controls={Boolean(reducedMotion)}
        aria-label={stage.label}
      />
    </div>
  )
}

const LIVES_FOR_SECRET = 3

// A poster or cover. On Super Mario Galaxy 2 (`oneUp`), tapping it farms a life.
export function PosterStage({ stage, title, oneUp = false }) {
  const [lives, setLives] = useState([])
  const taps = useRef(0)
  // Steam's portrait art is missing for some games; fall back to the header image.
  const [failed, setFailed] = useState(false)
  const src = failed ? stage.fallbackSrc : stage.src
  // Some entries have no art at all (a poster TMDB doesn't have): the title stands in.
  if (!src) return <div className="room-stage room-stage--poster"><p className="room-stage-title">{title}</p></div>
  const image = (
    <img
      src={src}
      alt={`${title} cover`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => !failed && stage.fallbackSrc && setFailed(true)}
    />
  )
  if (!oneUp) return <div className="room-stage room-stage--poster">{image}</div>

  const farm = () => {
    taps.current += 1
    if (taps.current >= LIVES_FOR_SECRET) findSecret('one-up')
    const id = `${Date.now()}-${taps.current}`
    setLives((current) => [...current, id].slice(-6))
  }
  return (
    <div className="room-stage room-stage--poster">
      <button type="button" className="room-poster-button" onClick={farm} aria-label={`${title} cover. Tap it a few times.`}>
        {image}
      </button>
      <div className="room-lives" aria-live="polite">
        <AnimatePresence>
          {lives.map((id) => (
            <motion.span
              key={id}
              className="room-life"
              initial={{ opacity: 0, y: 0, scale: 0.8 }}
              animate={{ opacity: [0, 1, 0], y: -60, scale: 1 }}
              transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
              onAnimationComplete={() => setLives((current) => current.filter((value) => value !== id))}
            >
              +1 life
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
