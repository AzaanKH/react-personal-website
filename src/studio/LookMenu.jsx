import { useContext, useEffect, useRef, useState } from 'react'
import { Palette } from 'lucide-react'
import { usePrefersReducedMotion } from '../lib/motion'
import useDismiss from '../lib/useDismiss'
import { StudioContext } from './context'
import { LOOKS } from './looks'

// The Style button in the Room's toolbar: how the room is drawn (looks.js), and a switch for
// the styles that keep moving. Its choices are kept for the next visit.
//
// `paused`: this machine is too slow for the moving, so it has stopped by itself. The switch
// keeps to what the visitor chose, and a note beside it says why nothing moves.
export default function LookMenu({ paused = false }) {
  const { look, moving, setLook } = useContext(StudioContext)
  const [open, setOpen] = useState(false)
  const holder = useDismiss(open, setOpen)
  const button = useRef(null)
  const panel = useRef(null)
  // On a short screen it can open past the edge of the page.
  useEffect(() => {
    if (open) panel.current?.scrollIntoView?.({ block: 'nearest' })
  }, [open])
  const reduced = usePrefersReducedMotion()
  if (!setLook) return null
  const { name, moves } = LOOKS.find(({ id }) => id === look)
  return (
    <div className="look-menu" ref={holder} onKeyDown={event => {
      if (!open || event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
      button.current.focus()
    }}>
      <button type="button" ref={button} className="model-detail" aria-expanded={open} aria-controls="look-panel"
        aria-label={`Style: ${name}`} onClick={() => setOpen(value => !value)}>
        <Palette aria-hidden="true" />Style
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
          {moves && !reduced && (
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
