import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import RoomOverlay from './RoomOverlay'
import ScrollCue from './ScrollCue'

// A short first-visit tour of the room: each step rings one part of the page (found by
// its data-tour attribute) and explains it. Shown once per browser; "Show me around"
// on the page replays it by firing a 'room-tour' event on window.
const STORAGE_KEY = 'room_tour_v1'

const STEPS = [
  { target: 'walls', title: 'This is my room', text: 'Four walls: the TV, the shelf, the desk, and the window. Pick one to go there, or scroll down. Everything on them opens a card with the story behind it, and most things turn in 3D.' },
  { target: 'secrets', title: 'Six secrets', text: 'They’re hidden around the room. Find all six to join the people who have.' },
  { target: 'inside', title: 'Or walk around', text: 'Step inside to look around the room in 3D.', wideOnly: true },
]

const RING_CLASS = 'room-tour-target'

function seenTour() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'done'
  } catch {
    return true
  }
}

// While the tour is closed, the scroll cue can show in its place (they share the bottom
// of the screen on a phone).
export default function RoomTour({ canGoInside, onGo }) {
  const reducedMotion = useReducedMotion()
  // No window during the prerender; the browser renders this fresh, so it reads storage here.
  // A deep link (/room#gaming) doesn't start it: its first step would scroll away from the
  // section the visitor came for. It stays unseen, so a later plain visit still shows it.
  const [step, setStep] = useState(() =>
    typeof window !== 'undefined' && !seenTour() && !window.location.hash ? 0 : -1,
  )
  // Bumped on every replay, so the ring and scroll rerun even if the step was already 0.
  const [run, setRun] = useState(0)
  const steps = STEPS.filter((item) => !item.wideOnly || canGoInside)
  const current = steps[step]

  useEffect(() => {
    const replay = () => {
      setStep(0)
      setRun((value) => value + 1)
    }
    window.addEventListener('room-tour', replay)
    return () => window.removeEventListener('room-tour', replay)
  }, [])

  // Ring the step's target and bring it into view.
  useEffect(() => {
    if (!current) return
    const element = document.querySelector(`[data-tour="${current.target}"]`)
    if (!element) return
    element.classList.add(RING_CLASS)
    element.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' })
    return () => element.classList.remove(RING_CLASS)
  }, [current, reducedMotion, run])

  const finish = () => {
    setStep(-1)
    try {
      localStorage.setItem(STORAGE_KEY, 'done')
    } catch {
      // It'll show again next visit.
    }
  }
  const next = () => (step + 1 < steps.length ? setStep(step + 1) : finish())

  return (
    <RoomOverlay>
      <AnimatePresence>
        {current && (
          <motion.div
            key="tour"
            className="room-tour"
            role="dialog"
            aria-modal="false"
            aria-labelledby="room-tour-title"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ type: 'spring', duration: 0.4, bounce: 0.15 }}
          >
            <p className="room-label room-label--accent">Quick tour · {step + 1} of {steps.length}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.target}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.18 }}
              >
                <p id="room-tour-title" className="room-tour-title">{current.title}</p>
                <p className="room-tour-text">{current.text}</p>
              </motion.div>
            </AnimatePresence>
            <div className="room-tour-actions">
              <button type="button" className="room-tour-skip" onClick={finish}>Skip</button>
              <button type="button" className="room-cta" onClick={next} autoFocus>
                {step + 1 < steps.length ? 'Next' : 'Start exploring'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!current && <ScrollCue onGo={onGo} />}
    </RoomOverlay>
  )
}
