import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const FINE_POINTER = '(hover: hover) and (pointer: fine)'
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const GAP = 12 // between the card and the row
const EDGE = 8 // the card keeps this far inside the window
const FOLLOW = 0.16 // how far the card closes on its target per 60Hz frame
const FRAME_MS = 1000 / 60
const MAX_TILT = 6 // degrees, from sideways speed
const BASE_TILT = 3
const FADE_MS = 300 // a little over the card's fade out (.hover-preview-card, index.css)

// Where the card goes for the row it's showing, in viewport pixels: above the row,
// centred on the cursor, or (keyboard) beside the list, else above the row's right end.
function placement({ row, mode, clientX }, card, list) {
  const { offsetWidth: w, offsetHeight: h } = card
  const r = row.getBoundingClientRect()
  if (mode === 'beside') {
    const right = list.getBoundingClientRect().right + GAP * 2
    if (right + w <= window.innerWidth - EDGE) return { x: right, y: Math.max(EDGE, r.top + r.height / 2 - h / 2) }
    // A full-width list has no room beside it: sit over the row's right end instead.
    clientX = r.right - w / 2 - GAP
  }
  const x = Math.max(EDGE, Math.min(window.innerWidth - w - EDGE, clientX - w / 2))
  const above = r.top - GAP - h
  return { x, y: above >= EDGE ? above : r.bottom + GAP }
}

const matches = (query) => typeof window !== 'undefined' && window.matchMedia(query).matches

// A picture that follows the cursor over a list (after Josh Puckett's site). Rows mark
// themselves with `data-preview="<key>"`; `render(key)` returns what the card shows,
// or null for a row without a picture. `preload()` lists the pictures to load ahead.
//
// The card rides just above the row under the cursor (below it when there's no room
// above) and follows the cursor sideways, tilting with its speed. So it covers rows
// you've passed, never the title you're reading. Keyboard focus parks it beside the
// row instead. Mouse only: touch has no hover, so phones just get the list. `media` narrows
// that further, for a list that shows its pictures another way at some widths. The card is
// decorative (aria-hidden): the row's own text names where it goes.
//
// Position is written straight to the element each frame, so following the cursor never
// re-renders React; only a change of row does.
export default function HoverPreview({ as: Tag = 'div', render, preload, media = FINE_POINTER, children, ...props }) {
  const list = useRef(null)
  const card = useRef(null)
  const motion = useRef({ x: 0, y: 0, lastX: 0, row: null, clientX: 0, mode: 'above', placed: false, frame: 0 })
  const [preview, setPreview] = useState({ key: null, on: false })
  const preloaded = useRef(false)
  const content = preview.key == null ? null : render(preview.key)

  const hide = () => {
    motion.current.row = null
    motion.current.placed = false
    setPreview((current) => (current.on ? { ...current, on: false } : current))
  }

  const show = (row, mode, clientX = 0) => {
    Object.assign(motion.current, { row, mode, clientX })
    const key = row.dataset.preview
    setPreview((current) => (current.key === key && current.on ? current : { key, on: true }))
  }

  useEffect(() => {
    if (!preview.on) return
    const state = motion.current
    const still = matches(REDUCED_MOTION)
    let last = 0
    // Scaled by the real frame time, so the follow and the lean feel the same on 60Hz and
    // 120Hz screens (a fixed per-frame step closes twice as fast at 120Hz, and leans half as far).
    const tick = (now) => {
      const frames = last ? Math.min(4, (now - last) / FRAME_MS) : 1
      last = now
      if (card.current && state.row) {
        const goal = placement(state, card.current, list.current)
        if (!state.placed || still) {
          Object.assign(state, { x: goal.x, y: goal.y, lastX: goal.x, placed: true })
        } else {
          const k = 1 - (1 - FOLLOW) ** frames
          state.x += (goal.x - state.x) * k
          state.y += (goal.y - state.y) * k
        }
        const lean = still ? 0 : Math.max(-MAX_TILT, Math.min(MAX_TILT, (state.x - state.lastX) * 0.5 / frames))
        state.lastX = state.x
        card.current.style.transform = `translate(${state.x}px, ${state.y}px) rotate(${BASE_TILT + lean}deg)`
      }
      state.frame = requestAnimationFrame(tick)
    }
    state.frame = requestAnimationFrame(tick)
    // The list moves under a still cursor while scrolling, so the row it named is stale.
    const onScroll = () => {
      state.row = null
      state.placed = false
      setPreview((current) => ({ ...current, on: false }))
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      cancelAnimationFrame(state.frame)
      document.removeEventListener('scroll', onScroll, { capture: true })
    }
  }, [preview.on])

  // Faded out, the card would stay on the page with its picture still animating.
  useEffect(() => {
    if (preview.on || preview.key == null) return
    const timer = setTimeout(() => setPreview({ key: null, on: false }), FADE_MS)
    return () => clearTimeout(timer)
  }, [preview])

  const rowFor = (event) => {
    const row = event.target.closest?.('[data-preview]')
    return row && list.current.contains(row) ? row : null
  }

  return (
    <Tag
      {...props}
      ref={list}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse' || preloaded.current || !preload || !matches(media)) return
        preloaded.current = true
        for (const { src, srcSet = '', sizes = '' } of preload()) Object.assign(new Image(), { sizes, srcset: srcSet, src })
      }}
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse' || !matches(media)) return
        const row = rowFor(event)
        if (row) show(row, 'above', event.clientX)
        else hide()
      }}
      onPointerLeave={hide}
      onFocus={(event) => {
        const row = rowFor(event)
        if (row && matches(media) && event.target.matches(':focus-visible')) show(row, 'beside')
      }}
      onBlur={hide}
      onClick={hide}
    >
      {children}
      {preview.key != null && content && createPortal(
        <div ref={card} className="hover-preview" data-on={preview.on ? '' : undefined} aria-hidden="true">
          <div className="hover-preview-card">{content}</div>
        </div>,
        document.body,
      )}
    </Tag>
  )
}
