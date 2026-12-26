import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Menu, X } from 'lucide-react'
import { goBack } from '../lib/history'
import { pageIds, routes } from '../lib/routes'
import DarkModeToggle from './DarkModeToggle'
import RouteLink from './RouteLink'
import RoomMark from './RoomMark'

const CONTROLS = 'a, button'

// The script in index.html runs the menu until React replaces the prerendered header. Read while
// that header is still there: whether its menu is open, and which of its controls has focus.
function readPrerendered() {
  const header = typeof document === 'undefined' ? null : document.querySelector('.site-header[data-prerendered]')
  return {
    open: Boolean(header?.querySelector('.menu-open')),
    focused: header ? [...header.querySelectorAll(CONTROLS)].indexOf(document.activeElement) : -1,
  }
}

export default function Navigation({ activePage, roomReturn, onNavigate, theme, setTheme }) {
  const [prerendered] = useState(readPrerendered)
  const [open, setOpen] = useState(prerendered.open)
  const toggled = useRef(false)
  const header = useRef(null)
  const menu = useRef(null)
  const links = useRef(null)
  const close = () => setOpen(false)

  // Carry on from the prerendered header: an open menu doesn't play its entrance again, and focus
  // returns to the same control. That waits for the page's layout effects, because the Room
  // focuses its heading in one, and focus leaving the header would close the menu.
  useLayoutEffect(() => {
    if (prerendered.open) links.current.getAnimations?.().forEach(animation => animation.finish())
  }, [prerendered])
  useEffect(() => {
    header.current.querySelectorAll(CONTROLS)[prerendered.focused]?.focus()
  }, [prerendered])

  // Close on a press outside the header. This can't be left to blur: Safari (iOS and macOS)
  // doesn't focus a link or button on click, so tapping a menu link blurred the focused one with
  // no relatedTarget, the menu closed on touchstart, and the tap landed on the page underneath.
  useEffect(() => {
    if (!open) return
    const onPointerDown = event => {
      if (!header.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])
  // Focus the first link a frame after opening. Cancelled if the menu closes first, or a quick
  // Escape had its focus on the Menu button taken back by the late frame. A menu opened before
  // React keeps the focus it has.
  useEffect(() => {
    if (!open || !toggled.current) return
    const frame = requestAnimationFrame(() => links.current?.querySelector('a')?.focus())
    return () => cancelAnimationFrame(frame)
  }, [open])
  const toggleMenu = () => {
    toggled.current = true
    setOpen(!open)
  }

  return (
    <header ref={header} className="site-header" data-prerendered={typeof window === 'undefined' || undefined}
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          event.preventDefault() // Home closes its open project on Escape too.
          close()
          menu.current.focus()
        }
      }}
      // Tabbing out closes it. A null relatedTarget (a tap in Safari, or the window losing focus)
      // is left to the pointerdown listener above.
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close()
      }}>
      <nav className="site-bar" aria-label="Main navigation">
        <RouteLink className="site-brand" to="home" aria-label="AK Home" onClick={close} onNavigate={onNavigate}>
          <RoomMark size={34} />
        </RouteLink>
        <div className="site-actions">
          <DarkModeToggle theme={theme} setTheme={setTheme} />
          <RouteLink to="contact" onNavigate={onNavigate} onClick={close}
            aria-current={activePage === 'contact' ? 'page' : undefined}>
            Contact <ArrowUpRight size={16} aria-hidden="true" />
          </RouteLink>
          <button ref={menu} className="site-menu" type="button" onClick={toggleMenu}
            aria-expanded={open} aria-label="Menu" aria-controls="site-links">
            <Menu aria-hidden="true" data-hidden={open || undefined} />
            <X aria-hidden="true" data-hidden={!open || undefined} />
          </button>
        </div>
        <div ref={links} id="site-links" className={open ? 'menu-open' : undefined}>
          {pageIds.filter(id => id !== 'contact' && !routes[id].navHidden).map(id => (
            id === 'room' && roomReturn ? (
              <RouteLink key={id} className="room-return" to="room" hash={roomReturn.hash}
                aria-label="Back to room" onClick={close} onNavigate={() => goBack(roomReturn.steps)}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span><span>Back to </span>room</span>
              </RouteLink>
            ) : <RouteLink key={id} to={id} onClick={close} onNavigate={onNavigate}
              aria-current={activePage === id ? 'page' : undefined}>
              {routes[id].label}
            </RouteLink>
          ))}
        </div>
      </nav>
    </header>
  )
}
