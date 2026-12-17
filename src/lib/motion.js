import { useSyncExternalStore } from 'react'

// Shared motion tokens. EASE_OUT is the site's one entrance curve (a strong ease-out:
// fast start, long settle); index.css mirrors it as --ease-out for CSS transitions.
export const EASE_OUT = [0.16, 1, 0.3, 1]

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

function subscribeToReducedMotion(callback) {
  const query = window.matchMedia(REDUCED_MOTION)
  query.addEventListener('change', callback)
  return () => query.removeEventListener('change', callback)
}

// The system setting, kept live. Motion's useReducedMotion reads it once per mount, so a
// page that was open when Reduce Motion was turned on kept animating its exit.
export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  )
}
