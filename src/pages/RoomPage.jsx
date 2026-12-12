import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { DoorOpen } from 'lucide-react'
import { RoomOverview } from '../studio/Diorama'
import ErrorBoundary from '../components/ErrorBoundary'
import FantasySection from '../components/interests/FantasySection'
import GamingSection from '../components/interests/GamingSection'
import MediaSection from '../components/interests/MediaSection'
import InspectCard from '../components/room/InspectCard'
import RoomProjects from '../components/room/RoomProjects'
import RoomInside from '../components/room/RoomInside'
import { DeskLinks, ObjectStrip, WallSection, WindowStrip } from '../components/room/RoomFlat'
import SecretsHud from '../components/room/SecretsHud'
import RoomTour from '../components/room/RoomTour'
import interests from '../data/interests.json'
import { objectById, WALLS } from '../data/room'
import { findSecret } from '../lib/roomSecrets'
import '../components/room/room.css'

// Walking around inside needs room to turn: wide screens only. Everything inside is
// also on the flat page, so nothing is lost below this.
const INSIDE_QUERY = '(min-width: 1024px)'
function subscribeWide(listener) {
  const query = window.matchMedia(INSIDE_QUERY)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
const useCanGoInside = () =>
  useSyncExternalStore(subscribeWide, () => window.matchMedia(INSIDE_QUERY).matches, () => false)

const CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

// The arrows of the code, as swipes: a touch screen has no arrow keys or B and A, so
// eight swipes (up, up, down, down, left, right, left, right) count on their own.
const SWIPE_PX = 40
const ARROWS = CODE.filter((key) => key.startsWith('Arrow')).length

// Listens for the classic cheat code anywhere on the page: keys, or swipes.
function useCheatCode() {
  useEffect(() => {
    let position = 0
    const feed = (key, fromTouch) => {
      position = key === CODE[position] ? position + 1 : key === CODE[0] ? 1 : 0
      if (position === CODE.length || (fromTouch && position === ARROWS)) {
        position = 0
        findSecret('code')
      }
    }
    const onKey = (event) => feed(event.key.length === 1 ? event.key.toLowerCase() : event.key, false)
    let start = null
    const onTouchStart = (event) => {
      const touch = event.touches[0]
      start = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null
    }
    const onTouchEnd = (event) => {
      const touch = event.changedTouches[0]
      if (!start || !touch) return
      const dx = touch.clientX - start.x
      const dy = touch.clientY - start.y
      start = null
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return
      feed(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dy > 0 ? 'ArrowDown' : 'ArrowUp', true)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
    }
  }, [])
}

// The shelf's media sections, from interests.json. A list with no entries is left out.
const MEDIA_SECTIONS = [
  { id: 'movies', label: 'Movies', tmdbType: 'movie', title: <>Now <em style={{ color: 'var(--color-accent)' }}>showing.</em></> },
  { id: 'shows', label: 'Shows', tmdbType: 'tv', title: <>On the <em style={{ color: 'var(--color-accent)' }}>queue.</em></> },
  { id: 'anime', label: 'Anime', tmdbType: 'tv', title: <>Next <em style={{ color: 'var(--color-accent)' }}>episode.</em></> },
].filter(({ id }) => interests[id].length > 0)

const wall = (id) => WALLS.find((item) => item.id === id)

// Scrolls without touching the URL: a hash change fires `popstate`, which App treats as
// navigation (and would move focus back to the h1).
function scrollToWall(id) {
  const target = document.getElementById(id)
  if (!target) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView?.({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  const heading = target.querySelector('h2, h3')
  heading?.setAttribute('tabindex', '-1')
  heading?.focus({ preventScroll: true })
}

// /room#ddia names an object: the page opens on its card (Home's "currently reading" links
// here). Object ids never match a section id (a test checks), so a hash is one or the other.
function hashObject() {
  try {
    return objectById(decodeURIComponent(window.location.hash.slice(1)))
  } catch {
    return null // a malformed escape, e.g. /room#%E0
  }
}

// Removes the hash, keeping any query. replaceState fires no popstate, so App doesn't
// treat it as navigation.
function dropHash() {
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
}

function closeDialogs() {
  for (const dialog of document.querySelectorAll('dialog.room-dialog[open]')) {
    if (typeof dialog.close === 'function') dialog.close()
    else dialog.removeAttribute('open')
  }
}

// Focus for a card the URL opened, once it closes: the object's own button (on the flat
// page's strip, or Inside, where focusing it turns to its wall), else its wall's heading,
// else the page's h1. Focus scrolls it into view if needed.
function focusObject(object) {
  const button = [...document.querySelectorAll('[data-object]')].find((element) => element.dataset.object === object.id)
  const target = button ?? document.getElementById(object.wall)?.querySelector('h2') ?? document.querySelector('.room-page h1')
  if (!button) target?.setAttribute('tabindex', '-1')
  // Focus scrolls the page to it. Inside, it would also scroll the 3D view sideways, which
  // RoomInside undoes (the camera does the turning).
  target?.focus()
}

// /room#gaming (and the old /gaming and /interests#… URLs, which land here) scrolls to
// that section; an object's hash scrolls to its wall, so closing the card leaves the
// visitor beside it. Sleeper and Steam load above the later sections and push them down,
// so it re-aligns once they've had a moment to arrive. Any input from the visitor wins: a
// scroll, a click (say on a wall link; screen readers can send a click with no pointer or
// key event before it), or a key.
const LANDING_CANCEL_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'click']

function useHashLanding() {
  useEffect(() => {
    const id = hashObject()?.wall ?? window.location.hash.slice(1)
    if (!id) return
    const align = () => document.getElementById(id)?.scrollIntoView?.({ block: 'start' })
    align()
    const timer = setTimeout(align, 1200)
    const cancel = () => clearTimeout(timer)
    for (const type of LANDING_CANCEL_EVENTS) window.addEventListener(type, cancel, { once: true, passive: true })
    return () => {
      cancel()
      for (const type of LANDING_CANCEL_EVENTS) window.removeEventListener(type, cancel)
    }
  }, [])
}

export default function RoomPage({ onNavigate }) {
  const canGoInside = useCanGoInside()
  const [stepInside, setStepInside] = useState(false)
  // The open card: a room.js object (opened by id), or a card built for a poster. A deep
  // link opens with its card up (not in the prerender, which has no URL hash).
  const [openObject, setOpenObject] = useState(() => (typeof window === 'undefined' ? null : hashObject()))
  const inside = stepInside && canGoInside
  useCheatCode()
  useHashLanding()

  // `linked`: the card the URL's hash opened (/room#ddia), while it's up; Back closes it.
  // `returnTo`: where focus goes when a card with no trigger closes. A card the URL opened
  // has no button to hand focus back to (the dialog returns it to the body), and neither
  // does one opened from inside it.
  const linked = useRef(openObject)
  const returnTo = useRef(openObject)

  // Opening another card from the URL's one (a game from a console card) replaces it, so
  // the hash no longer describes what's up: drop it, so Back doesn't close the new card.
  const open = useCallback((target) => {
    if (linked.current) {
      linked.current = null
      dropHash()
    }
    setOpenObject(typeof target === 'string' ? objectById(target) : target)
  }, [])

  // Closing drops an object's hash, so a reload doesn't bring the card back.
  const close = useCallback(() => {
    setOpenObject(null)
    const object = returnTo.current
    linked.current = returnTo.current = null
    if (hashObject()) dropHash()
    if (object) focusObject(object)
  }, [])

  // A fragment changed on an open Room page (address bar, a same-page link, Back/Forward):
  // the initializer above only reads it on mount. An object's hash opens its card over its
  // wall; leaving that hash (Back) closes the card it opened.
  useEffect(() => {
    const onHashChange = () => {
      const object = hashObject()
      if (object) {
        linked.current = returnTo.current = object
        setOpenObject(object)
        document.getElementById(object.wall)?.scrollIntoView?.({ block: 'start' })
      } else if (linked.current) {
        const previous = linked.current
        linked.current = returnTo.current = null
        // Leave the modal state now: until React removes the dialog, the rest of the page
        // is inert and can't take focus.
        closeDialogs()
        setOpenObject(null)
        // A section hash (#gaming) is the browser's to land on.
        if (!window.location.hash) focusObject(previous)
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return (
    <div className={`room-page ${inside ? 'is-inside' : ''}`}>
      <div className="page-shell pt-4 md:pt-8">
        <div className="room-header">
          <h1 className="display-heading page-title" style={{ color: 'var(--color-text)' }}>
            Azaan’s <em style={{ color: 'var(--color-accent)' }}>room.</em>
          </h1>
          <div className="room-header-actions">
            {canGoInside && !inside && (
              <button type="button" className="room-cta" data-tour="inside" onClick={() => setStepInside(true)}>
                <DoorOpen size={15} strokeWidth={1.75} aria-hidden="true" />
                Classic walkthrough
              </button>
            )}
            <div data-tour="secrets">
              <SecretsHud />
            </div>
          </div>
        </div>
        <p className="room-intro">
          {inside
            ? 'Turn between four walls and pick up objects in the original room.'
            : 'Choose an area to explore, inspect objects and find six hidden secrets.'}{' '}
          {!inside && (
            <button type="button" className="room-intro-link" onClick={() => window.dispatchEvent(new Event('room-tour'))}>
              Show me around
            </button>
          )}
        </p>
      </div>

      {inside ? (
        <RoomInside onOpen={open} onNavigate={onNavigate} onLeave={() => setStepInside(false)} />
      ) : (
        <div className="page-shell pb-16">
          <RoomOverview onGo={scrollToWall} onOpen={open} onNavigate={onNavigate} />

          <WallSection wall={wall('screen')}>
            {/* Each part has its own boundary: Sleeper or Steam failing must not take the
                rest of the wall down with it. */}
            <ErrorBoundary compact><FantasySection /></ErrorBoundary>
            <div className="room-project-pair">
              <h3>My fantasy football tools</h3>
              <RoomProjects sports onNavigate={onNavigate} />
            </div>
            <ErrorBoundary compact><GamingSection onOpen={open} /></ErrorBoundary>
            <ObjectStrip wall="screen" label="Every console I’ve owned" onOpen={open} />
          </WallSection>

          <WallSection wall={wall('shelf')}>
            <ObjectStrip wall="shelf" label="Keepsakes and books" onlyOwn onOpen={open} />
            {MEDIA_SECTIONS.map(({ id, label, tmdbType, title }, index) => (
              <ErrorBoundary key={id} compact>
                <MediaSection id={id} kicker={label} title={title} tmdbType={tmdbType} entries={interests[id]} reverse={index % 2 === 1} onOpen={open} />
              </ErrorBoundary>
            ))}
          </WallSection>

          <WallSection wall={wall('desk')}>
            <ObjectStrip wall="desk" label="On the desk" onOpen={open}>
              <DeskLinks onNavigate={onNavigate} />
            </ObjectStrip>
          </WallSection>

          <WallSection wall={wall('window')}>
            <WindowStrip onNavigate={onNavigate} />
          </WallSection>

          {MEDIA_SECTIONS.length > 0 && (
            <p className="mt-16 text-[0.7rem] leading-5" style={{ color: 'var(--color-text-secondary)' }}>
              Movie, show, and anime posters from{' '}
              <a className="hover-accent underline" href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer">TMDB</a>.
              This product uses the TMDB API but is not endorsed or certified by TMDB.
            </p>
          )}
        </div>
      )}

      <InspectCard key={openObject?.id} object={openObject} onClose={close} onNavigate={onNavigate} onOpen={open} />
      {!inside && <RoomTour autoStart={false} canGoInside={canGoInside} onGo={scrollToWall} />}
    </div>
  )
}
