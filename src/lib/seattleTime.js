import { useSyncExternalStore } from 'react'

// Seattle time. The window follows the clock there, whoever is looking.

const SEATTLE = 'America/Los_Angeles'
const MINUTE = 60_000

function seattleNow(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: SEATTLE, month: 'numeric', hour: 'numeric', hourCycle: 'h23' })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  )
  return {
    at: now.getTime(),
    month: Number(parts.month),
    hour: Number(parts.hour),
    label: new Intl.DateTimeFormat('en-US', { timeZone: SEATTLE, hour: 'numeric', minute: '2-digit' }).format(now),
  }
}

// Ticks once a minute; null during the prerender, so nothing time-based is baked in.
let clock = null
const clockListeners = new Set()
let clockTimer = null
function subscribeClock(listener) {
  clockListeners.add(listener)
  if (!clockTimer) {
    clockTimer = setInterval(() => {
      clock = seattleNow()
      for (const fn of clockListeners) fn()
    }, MINUTE)
  }
  return () => {
    clockListeners.delete(listener)
    if (!clockListeners.size) {
      clearInterval(clockTimer)
      clockTimer = null
      // A later subscriber reads the time fresh, not the last tick before everyone left.
      clock = null
    }
  }
}
function getClock() {
  if (!clock) clock = seattleNow()
  return clock
}
export const useSeattleClock = () => useSyncExternalStore(subscribeClock, getClock, () => null)
