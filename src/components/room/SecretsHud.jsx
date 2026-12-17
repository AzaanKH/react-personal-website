import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Sparkles } from 'lucide-react'
import { SECRETS } from '../../data/room'
import { dismissLatestSecret, useRoomSecrets } from '../../lib/roomSecrets'
import VictoryBurst from '../interests/VictoryBurst'

const FINISHED_KEY = 'room_finished_v1'
const TOAST_MS = 4000

function readFinished() {
  try {
    return JSON.parse(localStorage.getItem(FINISHED_KEY))
  } catch {
    return null
  }
}

// Reports this visitor's finish once. The request is shared, so a second effect run
// (Strict Mode, or the HUD remounting mid-request) waits for the same answer instead
// of sending a duplicate that the server would answer with `counted: false`.
let finishing = null
function reportFinish() {
  if (readFinished()) return null
  finishing ??= fetch('/api/finishers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ finished: true }) })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!Number.isInteger(data?.count)) return null
      // `counted` is false when the server already counted this network today (say, a
      // housemate): the puzzle is still done, but this finish isn't in the total.
      const record = { count: data.count, counted: data.counted !== false }
      try {
        localStorage.setItem(FINISHED_KEY, JSON.stringify(record))
      } catch {
        // Then it may be reported again next visit; the server counts once a day.
      }
      return record
    })
    .catch(() => null)
    .finally(() => {
      finishing = null
    })
  return finishing
}

// How many people have found all six. Fetched when the list opens; reported once per
// browser when this visitor finishes (netlify/functions/finishers.js).
function useFinishers(complete, open) {
  // Start from this visitor's saved finish, so a cached, older count can't show fewer.
  const [count, setCount] = useState(() => readFinished()?.count ?? null)
  const [mine, setMine] = useState(readFinished)
  const asked = useRef(false)
  // The count only grows, so a slow GET can't undo the POST that included this visitor.
  const keepHigher = (value) => setCount((current) => Math.max(current ?? 0, value))

  useEffect(() => {
    if (!open || asked.current) return
    asked.current = true
    fetch('/api/finishers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => Number.isInteger(data?.count) && keepHigher(data.count))
      .catch(() => {})
  }, [open])

  useEffect(() => {
    if (!complete) return
    reportFinish()?.then((record) => {
      if (!record) return
      setMine(record)
      keepHigher(record.count)
    })
  }, [complete])

  return { count, mine }
}

// The count with its icon tile, as on a game HUD (plus "Hints" until the first find). The tile bumps when the count goes up
// (not on load: the first render already has the stored count). Restarting the CSS
// animation takes a new element, so the tile is keyed by the number of bumps.
export function SecretsTally({ found, total }) {
  const [shown, setShown] = useState(found)
  const [bumps, setBumps] = useState(0)
  if (found !== shown) {
    setShown(found)
    if (found > shown) setBumps(bumps + 1)
  }
  return (
    <>
      <span key={bumps} className="secrets-key-tile" data-bump={bumps ? '' : undefined}>
        <Sparkles aria-hidden="true" />
      </span>
      <span><span className="sr-only">Secrets</span> {found}/{total}</span>
      {/* Until the first find, say what's inside: the list has a hint for each one. */}
      {found === 0 && <> <span className="secrets-key-hint">Hints</span></>}
    </>
  )
}

// `placement="toolbar"` is the clay key in the room's controls, whose list opens upward.
export default function SecretsHud({ placement }) {
  const toolbar = placement === 'toolbar'
  const { found, latest, total, complete } = useRoomSecrets()
  const [open, setOpen] = useState(false)
  const panel = useRef(null)

  useEffect(() => {
    if (!open) return
    const dismiss = event => {
      if (!panel.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open])

  const { count, mine } = useFinishers(complete, open)

  useEffect(() => {
    if (!latest) return
    const timer = setTimeout(dismissLatestSecret, TOAST_MS)
    return () => clearTimeout(timer)
  }, [latest])

  return (
    <div className="room-secrets" ref={panel} onKeyDown={event => {
      if (open && event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
      }
    }}>
      <button
        type="button"
        className={toolbar ? 'secrets-key' : 'room-chip room-chip--wide tabular-nums'}
        aria-expanded={open}
        aria-controls="room-secrets-list"
        onClick={() => setOpen((value) => !value)}
      >
        {toolbar ? <SecretsTally found={found.length} total={total} /> : (
          <>
            <Sparkles size={14} strokeWidth={1.75} aria-hidden="true" />
            Secrets {found.length}/{total}
          </>
        )}
      </button>

      {open && (
        <div id="room-secrets-list" className={toolbar ? 'room-secrets-panel room-secrets-panel--up' : 'room-secrets-panel'}>
          <ul>
            {SECRETS.map((secret) => {
              const isFound = found.includes(secret.id)
              return (
                <li key={secret.id} className={isFound ? 'is-found' : ''}>
                  <span className="room-secret-name">{isFound ? secret.name : '???'}</span>
                  <span className="room-secret-hint">{secret.hint}</span>
                </li>
              )
            })}
          </ul>
          <p className="room-secrets-count">
            {complete && mine && mine.counted !== false
              ? `You found all six${mine.count === 1 ? ', and you were the first' : ''}. ${(count ?? mine.count) === 1 ? 'You’re the only one so far.' : `${(count ?? mine.count).toLocaleString()} people have, you included.`}`
              : complete
                ? `You found all six.${count == null ? '' : ` ${count.toLocaleString()} ${count === 1 ? 'person has' : 'people have'} been counted.`}`
                : count == null
                  ? 'Find all six to join the finishers.'
                  : `${count.toLocaleString()} ${count === 1 ? 'person has' : 'people have'} found all six.`}
          </p>
        </div>
      )}
    </div>
  )
}

// A modal makes the body overlay inert. Keep the same timeout in the HUD as the
// toast moves between the dialog and the page.
export function SecretToast() {
  const { found, latest, total, complete } = useRoomSecrets()
  const reducedMotion = useReducedMotion()
  const latestSecret = SECRETS.find((secret) => secret.id === latest)
  return (
    <div className="room-toast-slot" aria-live="polite">
      <AnimatePresence>
        {latestSecret && (
          <motion.p
            key={latestSecret.id}
            className="room-toast"
            style={{ position: 'relative', isolation: 'isolate' }}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ type: 'spring', duration: 0.4, bounce: 0.2 }}
          >
            Secret found: <strong>{latestSecret.name}</strong> · {found.length}/{total}
            {!complete && <small>Hints for the rest are under Secrets.</small>}
            {/* The sixth find is the only toast with `complete` set (`latest` is never
                restored on load), so the confetti marks finishing the room, once. Its own
                presence boundary; see VictoryBurst. Behind the text (z -1 inside the
                isolated toast), so falling pieces don't cover it. */}
            <span className="absolute inset-0 -z-10">
              <AnimatePresence>{complete && !reducedMotion && <VictoryBurst key="burst" />}</AnimatePresence>
            </span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
