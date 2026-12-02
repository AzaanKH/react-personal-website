import { useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDown } from 'lucide-react'
import { WALLS } from '../../data/room'

// The map fills the first screen, so it can look like the whole page. Until the
// visitor scrolls (or the first wall is already in view), a pill at the bottom says
// the walls are below. Once they scroll it stays gone for this page load.
const SCROLLED_PX = 80
let dismissed = false

function shouldShow() {
  if (dismissed) return false
  const first = document.getElementById(WALLS[0].id)
  // The app scrolls <main>, not the window (App.jsx).
  const scrolled = first?.closest('main')?.scrollTop ?? window.scrollY
  if (scrolled > SCROLLED_PX || (first && first.getBoundingClientRect().top < window.innerHeight - 48)) {
    dismissed = true
    return false
  }
  return Boolean(first)
}

// Scroll events don't bubble, so listen in the capture phase to hear <main>'s.
function subscribe(onChange) {
  window.addEventListener('scroll', onChange, { capture: true, passive: true })
  window.addEventListener('resize', onChange)
  return () => {
    window.removeEventListener('scroll', onChange, { capture: true })
    window.removeEventListener('resize', onChange)
  }
}

// A pointer shortcut, like the map's markers: the wall list is the real navigation, so
// this stays out of the Tab order and away from screen readers.
export default function ScrollCue({ onGo }) {
  const show = useSyncExternalStore(subscribe, shouldShow, () => false)
  return (
    <AnimatePresence>
      {show && (
        <motion.button
          key="cue"
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className="room-scroll-cue"
          style={{ x: '-50%' }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 0.8, type: 'spring', duration: 0.5, bounce: 0.2 } }}
          exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
          onClick={() => {
            dismissed = true
            onGo(WALLS[0].id)
          }}
        >
          Scroll to the walls
          <ArrowDown size={14} strokeWidth={1.75} className="room-scroll-cue-arrow" />
        </motion.button>
      )}
    </AnimatePresence>
  )
}
