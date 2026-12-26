import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Menu, X } from 'lucide-react'
import { goBack } from '../lib/history'
import { pageIds, routes } from '../lib/routes'
import DarkModeToggle from './DarkModeToggle'
import RouteLink from './RouteLink'
import RoomMark from './RoomMark'

export default function Navigation({ activePage, roomReturn, onNavigate, theme, setTheme }) {
  const [open, setOpen] = useState(false)
  const header = useRef(null)
  const menu = useRef(null)
  const links = useRef(null)
  const close = () => setOpen(false)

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
  // Escape had its focus on the Menu button taken back by the late frame.
  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => links.current?.querySelector('a')?.focus())
    return () => cancelAnimationFrame(frame)
  }, [open])
  const toggleMenu = () => setOpen(!open)

  return (
    <header ref={header} className="site-header"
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
