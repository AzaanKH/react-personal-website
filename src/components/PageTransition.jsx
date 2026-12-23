import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, usePresenceData } from 'motion/react'
import { EASE_OUT, usePrefersReducedMotion } from '../lib/motion'
import { PageEnteredContext } from '../lib/pageEntered'

// `scroll` is where <main> was when the visitor left this page, on Back or Forward; a page
// opened by a link starts at its top.
export default function PageTransition({ children, focusHeading = false, scroll = 0 }) {
  const ref = useRef(null)
  // Set when the browser animated the move itself (lib/history.js): no fade, as with
  // reduced motion.
  const swiped = usePresenceData()
  const reduced = usePrefersReducedMotion() || swiped
  // Only an in-app navigation fades the page in (App's AnimatePresence skips the first
  // one), and that's exactly when focusHeading is set. Fixed at mount: focusHeading also
  // turns on for a history change within this page, which must not restart anything.
  // Under reduced motion or after a swipe the page doesn't fade in, so there's nothing to wait for.
  const [entered] = useState(() => {
    let resolve
    const promise = new Promise((done) => { resolve = done })
    return { promise, resolve, value: focusHeading && !reduced ? promise : null }
  })
  // Fixed at mount too: a page doesn't restart its entrance when the setting changes.
  const [still] = useState(!focusHeading || reduced)

  // Before the first paint, and only as the page arrives. Not in AnimatePresence's
  // onExitComplete, which runs after this page has mounted.
  const [arrivedAt] = useState(scroll)
  useLayoutEffect(() => {
    const main = ref.current.closest('main')
    if (main) main.scrollTop = arrivedAt
  }, [arrivedAt])

  // In case the animation never reports completing (an interrupted navigation).
  useEffect(() => {
    const timer = setTimeout(entered.resolve, 800)
    return () => clearTimeout(timer)
  }, [entered])

  // After client-side navigation, move focus to the new page's heading so screen
  // reader and keyboard users land on the new content instead of the old nav link.
  useEffect(() => {
    if (!focusHeading) return
    const heading = ref.current?.querySelector('[data-page-focus=first]') ?? ref.current?.querySelector('[data-page-focus]') ?? ref.current?.querySelector('h1')
    if (!heading) return

    // A row or card marked data-page-focus is a link, and stays in the tab order.
    if (heading.tabIndex < 0) heading.setAttribute('tabindex', '-1')
    heading.focus({ preventScroll: true })
  }, [focusHeading])

  return (
    <motion.div
      ref={ref}
      // Navigation is the most frequent motion on the site, and mode="wait" runs exit then
      // enter back to back, so both stay short: ~450ms door to door. The exit is ease-out
      // too; an ease-in exit spends its first frames looking like nothing happened.
      // Fragment targets scroll on mount. A slide would leave them 10px too high.
      // Reduced motion: no fade either way. In iOS Safari both fades ended with a blank
      // frame or two (the exit flashed the old page back; the entrance blanked the new one,
      // for ~180ms when the 3D room mounted right after).
      initial={still ? false : { opacity: 0, y: typeof window !== 'undefined' && window.location.hash ? 0 : 10 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { duration: 0.3, ease: EASE_OUT },
      }}
      exit={reduced ? undefined : {
        opacity: 0,
        transition: { duration: 0.15, ease: 'easeOut' },
      }}
      onAnimationComplete={entered.resolve}
      className="w-full"
      // Keep the initial and reduced-motion pages on the page background.
      // Safari can briefly clear a full-page compositing layer on navigation.
      style={still ? undefined : { willChange: 'opacity, transform' }}
    >
      <PageEnteredContext value={entered.value}>{children}</PageEnteredContext>
    </motion.div>
  )
}
