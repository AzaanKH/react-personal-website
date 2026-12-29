import { useContext, useEffect, useEffectEvent, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../lib/motion'
import useDismiss from '../lib/useDismiss'
import { StudioContext } from './context'
import { choseLook, LOOKS } from './looks'

// Once per page load, and never for someone who has already chosen a style.
let shone = false

// The Style button in the Room's toolbar: how the room is drawn (looks.js), and a switch for
// the styles that keep moving. Its choices are kept for the next visit.
//
// `paused`: this machine is too slow for the moving, so it has stopped by itself. The switch
// keeps to what the visitor chose, and a note beside it says why nothing moves.
//
// `warm(id)` gets a style ready to draw, and resolves when it is.
//
// The button wears every style's colours, and light runs round it once to say it's there. That
// comes after the room's own swing (`waiting`), so the two don't compete.
export default function LookMenu({ paused = false, waiting = false, warm }) {
  const { look, moving, setLook } = useContext(StudioContext)
  const [open, setOpen] = useState(false)
  const [shines, setShines] = useState(() => !shone && !choseLook())
  const stopShining = () => {
    shone = true
    setShines(false)
  }
  const holder = useDismiss(open, setOpen)
  const button = useRef(null)
  const panel = useRef(null)
  const reduced = usePrefersReducedMotion()
  const { name, moves } = LOOKS.find(({ id }) => id === look)
  const hasSwitch = Boolean(moves && !reduced)
  // On a short screen it can open past the edge of the page, and so can the switch's row, which
  // comes with a style that moves.
  useEffect(() => {
    if (open) panel.current?.scrollIntoView?.({ block: 'nearest' })
  }, [open, hasSwitch])
  // While it's open, one style after another, so the first one chosen doesn't wait for its
  // shaders. Not before the panel has faded in, and with time between them for a tap.
  const getReady = useEffectEvent(id => warm?.(id))
  useEffect(() => {
    if (!open) return
    let timer
    let closed = false
    const next = async ([{ id }, ...rest]) => {
      await getReady(id)
      if (!closed && rest.length) timer = setTimeout(next, 100, rest)
    }
    timer = setTimeout(next, 200, LOOKS)
    return () => {
      closed = true
      clearTimeout(timer)
    }
  }, [open])
  if (!setLook) return null
  return (
    <div className="look-menu" data-tour="look" ref={holder} onKeyDown={event => {
      if (!open || event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
      button.current.focus()
    }}>
      <button type="button" ref={button} className="model-detail look-button" data-shine={shines && !waiting ? '' : undefined} aria-expanded={open} aria-controls="look-panel"
        aria-label={`Style: ${name}`} onAnimationEnd={stopShining}
        onClick={() => { stopShining(); setOpen(value => !value) }}>
        <i className="look-wheel" aria-hidden="true" />Style
      </button>
      {open && (
        <div id="look-panel" ref={panel} className="look-panel">
          <fieldset>
            <legend className="sr-only">Room style</legend>
            {LOOKS.map(({ id, name }) => (
              <label key={id}>
                <input type="radio" name="look" value={id} checked={look === id} onChange={() => setLook({ look: id })} />
                <i data-look={id} aria-hidden="true" />{name}
              </label>
            ))}
          </fieldset>
          {hasSwitch && (
            <label className="look-moving">
              Moving scenery
              {/* Always here, so a screen reader announces the note when it comes. Not a span:
                  the toolbar styles and hides those. */}
              <small id="look-paused" role="status">{moving && paused && 'Paused: too slow on this device'}</small>
              <input type="checkbox" role="switch" aria-label="Moving scenery" aria-describedby="look-paused"
                checked={moving} onChange={event => setLook({ moving: event.target.checked })} />
            </label>
          )}
        </div>
      )}
    </div>
  )
}
