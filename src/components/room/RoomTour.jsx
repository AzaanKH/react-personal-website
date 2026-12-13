import { Fragment, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import RoomOverlay from './RoomOverlay'

// The guided tour only opens when a visitor chooses “Show me around”.
const STEPS = [
  { target: 'walls', title: 'This is my room', text: 'Choose the TV, shelf, desk or window. Select an object to see its story, or scroll down for the full collection.' },
  { target: 'secrets', title: 'Six secrets', text: 'They’re hidden around the room. Find all six to join the people who have.' },
  { target: 'inside', title: 'Enter room', text: 'Look around from inside the studio. Choose an area to move closer, or exit to return to the overview.' },
]

const PHONE_STEPS = [
  { target: 'walls', title: 'Explore the room', text: 'Tap an icon or a row to explore. Tap Room to come back.' },
  { target: 'secrets', title: 'Six secrets', text: 'Explore the room to find all six. Check your progress here.' },
  { target: 'inside', title: 'Switch views', text: 'Tap Inside view and drag to look around. Tap Outside view to return.' },
]

const RING_CLASS = 'room-tour-target'

export default function RoomTour({ phone, triggerRef }) {
  const reducedMotion = useReducedMotion()
  const [step, setStep] = useState(-1)
  // Bumped on every replay, so the ring and scroll rerun even if the step was already 0.
  const [run, setRun] = useState(0)
  const [steps, setSteps] = useState(STEPS)
  const current = steps[step]
  const panel = useRef(null)
  const Container = phone ? Fragment : RoomOverlay

  useEffect(() => {
    const replay = () => {
      setSteps((phone ? PHONE_STEPS : STEPS).filter(item => item.target !== 'inside' || document.querySelector('[data-tour=inside]')))
      setStep(0)
      setRun((value) => value + 1)
    }
    window.addEventListener('room-tour', replay)
    return () => window.removeEventListener('room-tour', replay)
  }, [phone])

  // Ring the step's target and bring it into view.
  useEffect(() => {
    if (!current) return
    const element = document.querySelector(`[data-tour="${current.target}"]`)
    if (!element) return
    element.classList.add(RING_CLASS)
    // On phones the tour sits below the room, beside it in landscape.
    // The room stays visible while the new instructions scroll into reach.
    const target = phone ? panel.current : element
    target?.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' })
    return () => element.classList.remove(RING_CLASS)
  }, [current, reducedMotion, run, phone])

  // The phone's Quick tour button is hidden until the exiting card leaves the DOM.
  const restoreFocus = () => {
    if (triggerRef) requestAnimationFrame(() => triggerRef.current?.focus())
  }
  const finish = () => setStep(-1)
  const next = () => (step + 1 < steps.length ? setStep(step + 1) : finish())

  return (
    <Container>
      <AnimatePresence onExitComplete={restoreFocus}>
        {current && (
          <motion.div
            key="tour"
            ref={panel}
            className="room-tour"
            role="dialog"
            aria-modal="false"
            aria-labelledby="room-tour-title"
            initial={{ opacity: 0, y: phone ? 0 : 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ type: 'spring', duration: 0.4, bounce: 0.15 }}
          >
            <p className="room-label room-label--accent">{!phone && 'Quick tour · '}{step + 1} of {steps.length}</p>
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
    </Container>
  )
}
