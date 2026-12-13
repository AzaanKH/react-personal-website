import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown } from 'lucide-react'
import { RoomOverview } from '../studio/Diorama'
import ErrorBoundary from '../components/ErrorBoundary'
import GamingSection from '../components/interests/GamingSection'
import InspectCard from '../components/room/InspectCard'
import MobileRoom from '../studio/MobileRoom'
import { DeskLinks, Football, MediaCredit, MediaShelves, ObjectStrip, WallSection, WindowStrip } from '../components/room/RoomFlat'
import SecretsHud from '../components/room/SecretsHud'
import RoomTour from '../components/room/RoomTour'
import { hashObject, phoneLocation, usePhoneLayout } from '../lib/roomLocation'
import { objectById, WALLS } from '../data/room'
import { findSecret } from '../lib/roomSecrets'
import '../components/room/room.css'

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

// Remove the card from the URL without triggering another navigation.
function dropObjectHash(phone) {
  if (phone) {
    // Closing a shared card leaves a real area to return to after a refresh.
    const { view, group } = phoneLocation()
    window.history.replaceState({ ...window.history.state, roomGroup: group }, '', `#view-${view}`)
    return
  }
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
}

function closeDialogs() {
  for (const dialog of document.querySelectorAll('dialog.room-dialog[open]')) {
    if (typeof dialog.close === 'function') dialog.close()
    else dialog.removeAttribute('open')
  }
}

// Return focus to the matching object on the full page after a deep link.
function focusObject(object) {
  const button = [...document.querySelectorAll('[data-object]')].find((element) => element.dataset.object === object.id)
  const target = button ?? document.getElementById(object.wall)?.querySelector('h2') ?? document.querySelector('.room-page h1')
  if (!button) target?.setAttribute('tabindex', '-1')
  target?.focus()
}

// /room#gaming (and the old /gaming and /interests#… URLs, which land here) scrolls to
// that section; an object's hash scrolls to its wall, so closing the card leaves the
// visitor beside it. Sleeper and Steam load above the later sections and push them down,
// so it re-aligns once they've had a moment to arrive. Any input from the visitor wins: a
// scroll, a click (say on a wall link; screen readers can send a click with no pointer or
// key event before it), or a key.
const LANDING_CANCEL_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'click']

function useHashLanding(phone) {
  useEffect(() => {
    if (phone) return
    const id = hashObject()?.wall ?? window.location.hash.slice(1)
    // RoomOverview handles its own camera links on arrival and hash changes.
    if (!id || id.startsWith('view-')) return
    const align = () => document.getElementById(id)?.scrollIntoView?.({ block: 'start' })
    align()
    const timer = setTimeout(align, 1200)
    const cancel = () => clearTimeout(timer)
    for (const type of LANDING_CANCEL_EVENTS) window.addEventListener(type, cancel, { once: true, passive: true })
    return () => {
      cancel()
      for (const type of LANDING_CANCEL_EVENTS) window.removeEventListener(type, cancel)
    }
  }, [phone])
}

export default function RoomPage({ onNavigate }) {
  // The open card: a room.js object (opened by id), or a card built for a poster. A deep
  // link opens with its card up (not in the prerender, which has no URL hash).
  const [openObject, setOpenObject] = useState(() => (typeof window === 'undefined' ? null : hashObject()))
  const phone = usePhoneLayout()
  useCheatCode()
  useHashLanding(phone)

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
      dropObjectHash(phone)
    }
    setOpenObject(typeof target === 'string' ? objectById(target) : target)
  }, [phone])

  // Closing drops an object's hash, so a reload doesn't bring the card back.
  const close = useCallback(() => {
    setOpenObject(null)
    const object = returnTo.current
    linked.current = returnTo.current = null
    if (hashObject()) dropObjectHash(phone)
    if (object) focusObject(object)
  }, [phone])

  // A fragment changed on an open Room page (address bar, a same-page link, Back/Forward):
  // the initializer above only reads it on mount. An object's hash opens its card over its
  // wall; leaving that hash (Back) closes the card it opened.
  useEffect(() => {
    const onHashChange = () => {
      const object = hashObject()
      if (object) {
        linked.current = returnTo.current = object
        setOpenObject(object)
        if (!phone) document.getElementById(object.wall)?.scrollIntoView?.({ block: 'start' })
      } else if (linked.current || phone) {
        const previous = linked.current
        linked.current = returnTo.current = null
        // Leave the modal state now: until React removes the dialog, the rest of the page
        // is inert and can't take focus.
        closeDialogs()
        setOpenObject(null)
        // A section hash (#gaming) is the browser's to land on.
        if (!phone && !window.location.hash) focusObject(previous)
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [phone])

  return (
    <div className="room-page">
      {phone
        ? <MobileRoom onOpen={open} onNavigate={onNavigate} />
        : <DesktopRoom open={open} onNavigate={onNavigate} />}
      <InspectCard key={openObject?.id} object={openObject} onClose={close} onNavigate={onNavigate} onOpen={open} />
      {!phone && <RoomTour />}
    </div>
  )
}

function DesktopRoom({ open, onNavigate }) {
  return (
    <>
      <div className="page-shell pt-4 md:pt-8">
        <div className="room-header">
          <h1 className="display-heading page-title" style={{ color: 'var(--color-text)' }}>
            Azaan’s <em style={{ color: 'var(--color-accent)' }}>room.</em>
          </h1>
          <div className="room-header-actions">
            <div data-tour="secrets">
              <SecretsHud />
            </div>
          </div>
        </div>
        <div className="room-guide">
          <button type="button" onClick={() => scrollToWall('screen')}>
            <ArrowDown size={17} aria-hidden="true" /> Scroll to collections
          </button>
          <button type="button" onClick={() => window.dispatchEvent(new Event('room-tour'))}>
            Show me around
          </button>
        </div>
      </div>

      <div className="page-shell pb-16">
        <RoomOverview onGo={scrollToWall} onOpen={open} onNavigate={onNavigate} />

        <WallSection wall={wall('screen')}>
          <ObjectStrip wall="screen" label="Every console I’ve owned" onOpen={open} />
          {/* Each part has its own boundary: Sleeper or Steam failing must not take the
              rest of the wall down with it. */}
          <Football onNavigate={onNavigate} />
          <ErrorBoundary compact><GamingSection onOpen={open} /></ErrorBoundary>
        </WallSection>

        <WallSection wall={wall('shelf')}>
          <ObjectStrip wall="shelf" label="Keepsakes and books" onlyOwn onOpen={open} />
          <MediaShelves onOpen={open} />
        </WallSection>

        <WallSection wall={wall('desk')}>
          <ObjectStrip wall="desk" label="On the desk" onOpen={open}>
            <DeskLinks onNavigate={onNavigate} />
          </ObjectStrip>
        </WallSection>

        <WallSection wall={wall('window')}>
          <WindowStrip onNavigate={onNavigate} />
        </WallSection>

        <MediaCredit />
      </div>
    </>
  )
}
