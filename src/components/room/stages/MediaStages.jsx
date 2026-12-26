import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { Camera, ChevronLeft, ChevronRight } from 'lucide-react'
import { findSecret } from '../../../lib/roomSecrets'

// The shelf keepsakes have photos from several angles. Reuse the same small
// AVIFs for the thumbnails and the main view on standard-density displays.
export function PhotoStage({ stage, index, select }) {
  const drag = useRef(null)
  const { views } = stage
  const view = views[index]
  const go = step => select((index + step + views.length) % views.length)

  const onPointerDown = event => {
    if (!event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, id: event.pointerId }
  }
  const onPointerUp = event => {
    const start = drag.current
    drag.current = null
    if (!start || start.id !== event.pointerId) return
    const dx = event.clientX - start.x
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
  }

  return (
    <div className="room-stage room-stage--photos" role="group" aria-roledescription="carousel" aria-label={stage.label}>
      <div className="room-photo-caption" aria-live="polite" aria-atomic="true">
        <Camera size={16} aria-hidden="true" />
        <span>My photos</span>
        <span>{index + 1} / {views.length}</span>
        <span className="sr-only">{view.label}</span>
      </div>
      <div className="room-photo-frame" onPointerDown={onPointerDown} onPointerUp={onPointerUp}
        onLostPointerCapture={() => { drag.current = null }}>
        <picture>
          <source type="image/avif" srcSet={`${view.base}-640.avif 640w, ${view.base}-1080.avif 1080w`} sizes="(min-width: 768px) 360px, 75vw" />
          <img src={`${view.base}-640.webp`} srcSet={`${view.base}-640.webp 640w, ${view.base}-1080.webp 1080w`}
            sizes="(min-width: 768px) 360px, 75vw" alt={`${stage.label}, ${view.label}`} data-angle={view.id}
            width="640" height="800" draggable="false" />
        </picture>
      </div>
      <button type="button" className="room-chip room-photo-prev" aria-label="Previous view" onClick={() => go(-1)}>
        <ChevronLeft size={19} aria-hidden="true" />
      </button>
      <button type="button" className="room-chip room-photo-next" aria-label="Next view" onClick={() => go(1)}>
        <ChevronRight size={19} aria-hidden="true" />
      </button>
      <div className="room-thumbnails">
        {views.map((item, i) => (
          <button key={item.id} type="button" aria-label={item.label} title={item.label}
            aria-current={i === index ? 'true' : undefined} onClick={() => select(i)}>
            <picture>
              <source type="image/avif" srcSet={`${item.base}-640.avif`} />
              <img src={`${item.base}-640.webp`} alt="" draggable="false" />
            </picture>
          </button>
        ))}
      </div>
    </div>
  )
}

const LIVES_FOR_SECRET = 3

// Whether a tile on the page has already loaded this picture.
const onPage = (src) => [...document.images].some((image) => image.currentSrc === src && image.naturalWidth > 0)

// A poster or cover. On Super Mario Galaxy 2 (`oneUp`), tapping it farms a life.
export function PosterStage({ stage, title, oneUp = false }) {
  const [lives, setLives] = useState([])
  const taps = useRef(0)
  // Steam's portrait art is missing for some games; fall back to the header image.
  const [failed, setFailed] = useState(false)
  const src = failed ? stage.fallbackSrc : stage.src
  // Opened from a tile that has the small picture, the card shows that one until the large
  // one has loaded, and keeps it on a 1x screen or if the large one fails.
  const { small } = stage
  const [showSmall, setShowSmall] = useState(() => Boolean(small) && onPage(small.src))
  useEffect(() => {
    if (!showSmall || window.devicePixelRatio <= 1) return
    let closed = false
    const large = new Image()
    large.referrerPolicy = 'no-referrer'
    large.src = stage.src
    large.decode().then(() => !closed && setShowSmall(false), () => {})
    return () => { closed = true }
  }, [showSmall, stage.src])
  // Some entries have no art at all (a poster TMDB doesn't have): the title stands in.
  if (!src) return <div className="room-stage room-stage--poster"><p className="room-stage-title">{title}</p></div>
  const image = (
    <img
      src={src}
      // Laid out at the large picture's size.
      {...(showSmall && !failed && { srcSet: `${small.src} ${small.width}w`, sizes: `${small.width * 2}px` })}
      alt={`${title} cover`}
      referrerPolicy="no-referrer"
      onError={() => !failed && stage.fallbackSrc && setFailed(true)}
    />
  )
  if (!oneUp) return <div className="room-stage room-stage--poster">{image}</div>

  const farm = () => {
    taps.current += 1
    if (taps.current >= LIVES_FOR_SECRET) findSecret('one-up')
    // Each life rises from a slightly different spot, so fast taps don't stack them.
    const life = { id: `${Date.now()}-${taps.current}`, dx: Math.round((Math.random() * 2 - 1) * 36) }
    setLives((current) => [...current, life].slice(-6))
  }
  return (
    <div className="room-stage room-stage--poster">
      <button type="button" className="room-poster-button" data-press onClick={farm} aria-label={`${title} cover. Tap it a few times.`}>
        {image}
      </button>
      <div className="room-lives" aria-live="polite">
        <AnimatePresence>
          {lives.map(({ id, dx }) => (
            <m.span
              key={id}
              className="room-life"
              style={{ left: dx }}
              initial={{ opacity: 0, y: 0, scale: 0.8 }}
              animate={{ opacity: [0, 1, 0], y: -60, scale: 1 }}
              transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
              onAnimationComplete={() => setLives((current) => current.filter((life) => life.id !== id))}
            >
              +1 life
            </m.span>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}
