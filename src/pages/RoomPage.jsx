import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { DoorOpen } from 'lucide-react'
import Kicker from '../components/Kicker'
import InspectCard from '../components/room/InspectCard'
import RoomInside from '../components/room/RoomInside'
import { RoomExplore, RoomIndex } from '../components/room/RoomQuick'
import SecretsHud from '../components/room/SecretsHud'
import RoomTour from '../components/room/RoomTour'
import { objectById } from '../data/room'
import { findSecret } from '../lib/roomSecrets'
import '../components/room/room.css'

// Walking around inside needs room to turn: wide screens only. Everything inside is
// also in Explore and Index, so nothing is lost below this.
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

const MODES = [
  { id: 'explore', label: 'Explore' },
  { id: 'index', label: 'Index' },
]

export default function RoomPage({ onNavigate }) {
  const canGoInside = useCanGoInside()
  const [mode, setMode] = useState('explore')
  const [wall, setWall] = useState('desk')
  // The open card: a room.js object (opened by id) or a game card built on the fly.
  const [openObject, setOpenObject] = useState(null)
  const inside = mode === 'inside' && canGoInside
  useCheatCode()

  const open = useCallback((target) => setOpenObject(typeof target === 'string' ? objectById(target) : target), [])
  const close = useCallback(() => setOpenObject(null), [])

  return (
    <div className={`room-page ${inside ? 'is-inside' : ''}`}>
      <div className="page-shell pt-4 md:pt-8">
        <Kicker className="mb-5">Every object opens</Kicker>
        <div className="room-header">
          <h1 className="display-heading page-title" style={{ color: 'var(--color-text)' }}>
            Azaan’s <em style={{ color: 'var(--color-accent)' }}>room.</em>
          </h1>
          <div className="room-header-actions">
            {canGoInside && !inside && (
              <button type="button" className="room-cta" data-tour="inside" onClick={() => setMode('inside')}>
                <DoorOpen size={15} strokeWidth={1.75} aria-hidden="true" />
                Step inside
              </button>
            )}
            {!inside && (
              <div role="group" aria-label="View" className="room-segment">
                {MODES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`room-seg ${mode === item.id ? 'is-on' : ''}`}
                    aria-pressed={mode === item.id}
                    onClick={() => setMode(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
            <div data-tour="secrets">
              <SecretsHud />
            </div>
          </div>
        </div>
        <p className="room-intro">
          The things on my desk, shelf, and TV stand, and what each one means to me. Click anything to pick it up; most of them turn in 3D. Six secrets are hidden around the room.{' '}
          {!inside && (
            <button type="button" className="room-intro-link" onClick={() => {
                // The tour points at Explore's drawing and buttons.
                setMode('explore')
                window.dispatchEvent(new Event('room-tour'))
              }}>
              Show me around
            </button>
          )}
        </p>
      </div>

      {inside ? (
        <RoomInside onOpen={open} onNavigate={onNavigate} onLeave={() => setMode('explore')} />
      ) : (
        <div className="page-shell pb-16">
          {mode === 'index' ? (
            <RoomIndex onOpen={open} onNavigate={onNavigate} />
          ) : (
            <RoomExplore wall={wall} onWall={setWall} onOpen={open} onNavigate={onNavigate} />
          )}
        </div>
      )}

      <InspectCard key={openObject?.id} object={openObject} onClose={close} onNavigate={onNavigate} onOpen={open} />
      {/* The tour points at Explore's parts, so it hides while Index is showing (staying mounted, so a replay still arrives). */}
      {!inside && <RoomTour canGoInside={canGoInside} paused={mode === 'index'} view={wall} />}
    </div>
  )
}
