import { useRef, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { pageIds, routes } from '../lib/routes'
import DarkModeToggle from './DarkModeToggle'
import RouteLink from './RouteLink'
import RoomMark from './RoomMark'

export default function Navigation({ activePage, onNavigate, theme, setTheme }) {
  const [open, setOpen] = useState(false)
  const menu = useRef(null)
  const links = useRef(null)
  const close = () => setOpen(false)
  function toggleMenu() {
    setOpen(!open)
    if (!open) requestAnimationFrame(() => links.current?.querySelector('a')?.focus())
  }

  return (
    <header className="site-header"
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          close()
          menu.current.focus()
        }
      }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close() }}>
      <nav className="site-bar" aria-label="Main navigation">
        <RouteLink className="site-brand" to="home" aria-label="AK Home" onClick={close} onNavigate={onNavigate}>
          <RoomMark size={34} />AK
        </RouteLink>
        <div className="site-actions">
          <DarkModeToggle theme={theme} setTheme={setTheme} />
          <RouteLink to="contact" onNavigate={onNavigate} onClick={close}
            aria-current={activePage === 'contact' ? 'page' : undefined}>
            Contact <ArrowUpRight size={16} />
          </RouteLink>
          <button ref={menu} className="site-menu" type="button" onClick={toggleMenu}
            aria-expanded={open} aria-label="Menu" aria-controls="site-links">
            {open ? <X /> : <Menu />}
          </button>
        </div>
        <div ref={links} id="site-links" className={open ? 'menu-open' : undefined}>
          {pageIds.filter(id => id !== 'contact' && !routes[id].navHidden).map(id => (
            <RouteLink key={id} to={id} onClick={close} onNavigate={onNavigate}
              aria-current={activePage === id ? 'page' : undefined}>
              {routes[id].label}
            </RouteLink>
          ))}
        </div>
      </nav>
    </header>
  )
}
