import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { RoomOverview } from '../studio/Diorama'
import { collections, collectionHash, collectionLocation } from '../studio/collections'
import RoomOverlay from '../components/room/RoomOverlay'
import { SecretToast } from '../components/room/SecretsHud'
import InspectCard from '../components/room/InspectCard'
import MobileRoom from '../studio/MobileRoom'
import RoomTour from '../components/room/RoomTour'
import HomeIntro from '../components/room/HomeIntro'
import { hashObject, usePhoneLayout } from '../lib/roomLocation'
import { OBJECTS, roomCard, WALLS } from '../data/room'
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

// Remove the card from the URL without triggering another navigation.
function dropObjectHash() {
  const { view, group } = collectionLocation()
  window.history.replaceState(window.history.state, '', collectionHash(view, group))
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

// The room is the home page: the introduction, and the projects and everything else that's in it.
// The room's own address, /room, comes here too (lib/routes.js), and each place in it has one:
// /#paxos opens a project, /#view-shelf an area and /#ddia an object's card.
export default function HomePage({ onNavigate }) {
  // The open card: a room.js object (opened by id), or a card built for a poster. A deep
  // link opens with its card up (not in the prerender, which has no URL hash).
  const [openObject, setOpenObject] = useState(() => (typeof window === 'undefined' ? null : hashObject()))
  const phone = usePhoneLayout()
  useCheatCode()

  // The room runs under the header, so <main> drops its header padding (studio.css,
  // mobileRoom.css). Marked from here, not matched with #main:has(.room-page): iOS Safari
  // kept that match for a frame after the Room left, and the next page drew 66px too high.
  // A layout effect, so the mark comes and goes in the same commit as the page.
  useLayoutEffect(() => {
    const main = document.getElementById('main')
    if (!main) return undefined
    main.dataset.room = phone ? 'phone' : ''
    return () => { delete main.dataset.room }
  }, [phone])

  // Book covers are local and small (~130 KB together). Fetched once the page is idle, so a
  // book's card opens with its cover instead of drawing it a beat later.
  useEffect(() => {
    const covers = OBJECTS.flatMap(({ stage }) => (stage.type === 'poster' && stage.src?.startsWith('/') ? [stage.src] : []))
    const load = () => covers.forEach((src) => { new Image().src = src })
    if (typeof window.requestIdleCallback !== 'function') {
      const timer = setTimeout(load, 1500)
      return () => clearTimeout(timer)
    }
    const idle = window.requestIdleCallback(load, { timeout: 4000 })
    return () => window.cancelIdleCallback(idle)
  }, [])

  // `linked`: the card the URL's hash opened (/#ddia), while it's up; Back closes it.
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
      dropObjectHash()
    }
    setOpenObject(typeof target === 'string' ? roomCard(target) : target)
  }, [])

  // Closing drops an object's hash, so a reload doesn't bring the card back.
  const close = useCallback(() => {
    setOpenObject(null)
    const object = returnTo.current
    linked.current = returnTo.current = null
    if (hashObject()) dropObjectHash()
    if (object) focusObject(object)
  }, [])

  // A fragment changed on the open page (address bar, a same-page link, Back/Forward):
  // the initializer above only reads it on mount. An object's hash opens its card over its
  // wall; leaving that hash (Back) closes the card it opened.
  useEffect(() => {
    const onHashChange = () => {
      const object = hashObject()
      if (object) {
        linked.current = returnTo.current = object
        setOpenObject(object)
      } else if (linked.current || phone) {
        const previous = linked.current
        linked.current = returnTo.current = null
        // Leave the modal state now: until React removes the dialog, the rest of the page
        // is inert and can't take focus.
        closeDialogs()
        setOpenObject(null)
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
      {!openObject && <RoomOverlay><SecretToast /></RoomOverlay>}
      <InspectCard key={openObject?.id} object={openObject} onClose={close} onNavigate={onNavigate} onOpen={open} />
    </div>
  )
}

function DesktopRoom({ open, onNavigate }) {
  const tourButton = useRef(null)
  return (
    <>
      <div className="page-shell pt-4 md:pt-8">
        <div className="room-header">
          <h1 className="display-heading page-title" style={{ color: 'var(--color-text)' }}>
            Azaan <em style={{ color: 'var(--color-accent)' }}>Khalfe</em>
          </h1>
          <HomeIntro />
        </div>
        <div className="room-guide">
          <details className="room-index" onKeyDown={event => {
            if (event.key === 'Escape') {
              event.currentTarget.open = false
              event.currentTarget.querySelector('summary').focus()
            }
          }}>
            <summary>Browse all collections <ChevronDown size={16} aria-hidden="true" /></summary>
            <nav aria-label="All collections">
              {WALLS.filter(({ id }) => id !== 'desk').map(({ id, title }) => (
                <div key={id}>
                  <strong>{title}</strong>
                  {(collections[id].length ? collections[id] : [{ label: id === 'notebook' ? 'About & posts' : 'Photos & contact' }]).map(item => (
                    <a key={item.label} href={collectionHash(id, item.id)} onClick={event => {
                      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                        event.currentTarget.closest('details').open = false
                      }
                    }}>{item.title ?? item.label}</a>
                  ))}
                </div>
              ))}
            </nav>
          </details>
          <button type="button" ref={tourButton} onClick={() => {
            // It's about the whole room, so it starts from there.
            onNavigate?.('home')
            requestAnimationFrame(() => window.dispatchEvent(new Event('room-tour')))
          }}>
            Show me around
          </button>
        </div>
        <RoomTour triggerRef={tourButton} />
      </div>

      <div className="page-shell pb-16">
        <RoomOverview onOpen={open} onNavigate={onNavigate} />
      </div>
    </>
  )
}
