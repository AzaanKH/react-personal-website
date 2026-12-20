import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup, configure } from '@testing-library/react'
import { MotionGlobalConfig } from 'motion/react'
import { resetGameDay } from '../src/lib/gameDay'
import { resetKeptRoom } from '../src/studio/keptRoom'

// findBy*/waitFor give up after 1s by default; the Room tests chain several, and on a
// busy machine (or one capped to half its CPUs, see scripts/lib/cpuBudget.js) one could miss.
configure({ asyncUtilTimeout: 3000 })

// Finish animations instantly so AnimatePresence page swaps complete synchronously-ish.
MotionGlobalConfig.skipAnimations = true

function installMatchMedia(matches = false) {
  window.matchMedia = vi.fn((query) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
}

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Never reports an intersection, so in-view animations (useInView) stay idle.
class IntersectionObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return [] }
}

beforeEach(() => {
  installMatchMedia(false)
  globalThis.ResizeObserver = ResizeObserverStub
  globalThis.IntersectionObserver = IntersectionObserverStub
  localStorage.clear()
  sessionStorage.clear()
  document.documentElement.classList.remove('dark')
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  cleanup()
  // Module-level store (Home and /room share it): each test starts with no schedule.
  resetGameDay()
  // Home and the Room hand one 3D room between them (keptRoom.js): never across tests.
  resetKeptRoom()
  vi.unstubAllGlobals()
})

export { installMatchMedia }
