import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { AnimatePresence, m, useIsPresent, useReducedMotion } from 'motion/react'
import { EASE_OUT } from '../../lib/motion'

// The guided tour only opens when a visitor chooses “Show me around”.
const STEPS = [
  { target: 'projects', title: 'Start with a project', text: 'Pick a screen to see the project in action and find out how I built it.' },
  { target: 'walls', title: 'Look around', text: 'The shelf holds a few favorites. The TV has the full library. The notebook on the ottoman is about me, and has my blog.' },
  { target: 'look', title: 'Change the style', text: 'See the room as clay, anime, a storybook, pixel art or a blueprint.' },
  { target: 'secrets', title: 'Six secrets', text: 'I hid six surprises in the room. Check here to see which ones you’ve found.' },
  { target: 'inside', title: 'Enter room', text: 'Look around from inside the studio. Choose an area to move closer, or exit to return to the overview.' },
]

// Two lines each at most, 320px wide too: a third scrolls the top of the room out of view.
const PHONE_STEPS = [
  { target: 'projects', title: 'Start with a project', text: 'Each screen is something I built. Tap one to see what it does.' },
  { target: 'walls', title: 'Explore the room', text: 'Tap the shelf and TV for favorites, or the notebook for more about me.' },
  { target: 'look', title: 'Change the style', text: 'The color wheel redraws the room as anime, pixel art or a blueprint.' },
  { target: 'secrets', title: 'Six secrets', text: 'Explore the room to find all six. Check your progress here.' },
  { target: 'inside', title: 'Switch views', text: 'The door takes you in. Drag to look around, then tap it to leave.' },
]

const RING_CLASS = 'room-tour-target'

// One step's text. Steps crossfade (popLayout takes the leaving one out of the flow, so the
// phone tour's floated counter still wraps the new text), and the leaving one gives up the
// title id and hides from assistive tech as soon as it starts to go.
function StepText({ step, ref }) {
  const present = useIsPresent()
  return (
    <m.div
      ref={ref}
      aria-hidden={present ? undefined : true}
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
    >
      <p id={present ? 'room-tour-title' : undefined} className="room-tour-title">{step.title}</p>
      <p className="room-tour-text">{step.text}</p>
    </m.div>
  )
}

// The phone panel sits in the page above the directory, so it opens by growing its height:
// the directory slides down instead of jumping. While it leaves it's marked data-leaving, so
// the guide row above (mobileRoom.css) unfolds as it collapses rather than after.
// overflow clip, not hidden: Next's autoFocus scrolled a hidden-overflow box to show the
// bottom first. flow-root keeps the panel's bottom margin inside the measured height (it
// collapsed through once the height went auto, and the directory jumped 12px). The curve
// matches the guide row's, so the room and the directory move evenly.
// `onOpen` runs once it has its height.
function PhonePanel({ dialog, onOpen, children }) {
  const present = useIsPresent()
  return (
    <m.div
      style={{ overflow: 'clip', display: 'flow-root' }}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
      onAnimationComplete={() => { if (present) onOpen() }}
    >
      <div {...dialog} data-leaving={present ? undefined : ''}>{children}</div>
    </m.div>
  )
}

export default function RoomTour({ phone, triggerRef }) {
  const reducedMotion = useReducedMotion()
  const [step, setStep] = useState(-1)
  // Bumped on every replay, so the ring and scroll rerun even if the step was already 0.
  const [run, setRun] = useState(0)
  const [steps, setSteps] = useState(STEPS)
  const current = steps[step]
  const panel = useRef(null)

  useEffect(() => {
    const replay = () => {
      setSteps((phone ? PHONE_STEPS : STEPS).filter(item => !['inside', 'look'].includes(item.target) || document.querySelector(`[data-tour=${item.target}]`)))
      setStep(0)
      setRun((value) => value + 1)
    }
    window.addEventListener('room-tour', replay)
    return () => window.removeEventListener('room-tour', replay)
  }, [phone])

  // On phones the tour sits between the room and the list, or beside the room in landscape.
  // Its steps are about the room above it, so it goes to the bottom of the screen.
  function bringIntoView() {
    const target = phone ? panel.current : document.querySelector(`[data-tour="${current?.target}"]`)
    target?.scrollIntoView?.({ block: phone ? 'end' : 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' })
  }
  const showStep = useEffectEvent(bringIntoView)

  // Ring the step's target and bring it into view.
  useEffect(() => {
    if (!current) return
    const element = document.querySelector(`[data-tour="${current.target}"]`)
    if (!element) return
    element.classList.add(RING_CLASS)
    showStep()
    return () => element.classList.remove(RING_CLASS)
  }, [current, run])

  // Restore focus once the exiting card uncovers the trigger.
  const restoreFocus = () => {
    if (triggerRef) requestAnimationFrame(() => triggerRef.current?.focus())
  }
  const finish = () => setStep(-1)
  const next = () => (step + 1 < steps.length ? setStep(step + 1) : finish())

  const dialog = {
    ref: panel,
    className: 'room-tour',
    role: 'dialog',
    'aria-modal': 'false',
    'aria-labelledby': 'room-tour-title',
    onKeyDown: event => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        finish()
      }
    },
  }
  const body = current && (
    <>
      <p className="room-label room-label--accent">{!phone && 'Quick tour · '}{step + 1} of {steps.length}</p>
      {/* A crossfade, not mode="wait": waiting left the panel empty between steps. */}
      <div className="relative">
        <AnimatePresence mode="popLayout" initial={false}>
          <StepText key={current.target} step={current} />
        </AnimatePresence>
      </div>
      <div className="room-tour-actions">
        <button type="button" className="room-tour-skip" onClick={finish}>Skip</button>
        <button type="button" className="room-cta" onClick={next} autoFocus>
          {step + 1 < steps.length ? 'Next' : 'Start exploring'}
        </button>
      </div>
    </>
  )

  return (
    <AnimatePresence onExitComplete={restoreFocus}>
      {current && (phone ? (
        // The page may have been too short to scroll until the panel had its height.
        <PhonePanel key="tour" dialog={dialog} onOpen={bringIntoView}>{body}</PhonePanel>
      ) : (
        <m.div
          key="tour"
          {...dialog}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ type: 'spring', duration: 0.4, bounce: 0.15 }}
        >
          {body}
        </m.div>
      ))}
    </AnimatePresence>
  )
}
