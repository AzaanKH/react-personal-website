import { useEffect, useState } from 'react'
import { REQUEST_TIMEOUT_MS, fetchSleeperSummary } from '../lib/sleeper'

// v5: how each finished week's games went. Bump when the summary shape changes.
const CACHE_KEY = 'sleeper_summary_v5'
export const SLEEPER_REFRESH_MS = 3 * 60 * 1000
// After a failure: this, then twice as long each time, up to a minute. An outage at Sleeper's end
// tells the browser nothing when it's over, so the last wait is how late the score can be.
const RETRY_MS = 2000
const RETRY_MAX_MS = 60 * 1000

const UNAVAILABLE = 'Sleeper is unavailable right now.'

// The last summary, when it couldn't be saved: storage then still holds an older one.
let unsaved = null
// Until when Sleeper asked to be left alone (429). Kept here so that closing football and opening
// it again doesn't ask sooner.
let heldUntil = 0

function readCache() {
  if (unsaved) return unsaved
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY)) ?? null
  } catch {
    return null
  }
}

function writeCache(summary) {
  unsaved = null
  try {
    if (summary) localStorage.setItem(CACHE_KEY, JSON.stringify(summary))
    else localStorage.removeItem(CACHE_KEY)
  } catch {
    // Storage full or unavailable: it's kept for this visit only.
    unsaved = summary
  }
}

// Every wait is at most SLEEPER_REFRESH_MS. A longer one, or a summary from the future, means the
// clock was changed.
const isStale = () => {
  const age = Date.now() - (readCache()?.fetchedAt ?? 0)
  return !(age >= 0 && age < SLEEPER_REFRESH_MS)
}
const isHeld = () => {
  const left = heldUntil - Date.now()
  return left > 0 && left <= SLEEPER_REFRESH_MS
}

export function resetSleeper() {
  unsaved = null
  heldUntil = 0
}

// Checks Sleeper every few minutes while the tab is visible (scores move during games), and
// sooner after a failure. The last good result is kept in localStorage and stays on screen if
// Sleeper fails. `settled`: this visit's first check is over (or wasn't needed), so what's shown
// isn't about to change.
export function useSleeper() {
  const [summary, setSummary] = useState(readCache)
  const [error, setError] = useState(() => (isStale() && isHeld() ? UNAVAILABLE : null))
  const [loading, setLoading] = useState(() => readCache() === null && !isHeld())
  const [settled, setSettled] = useState(() => !isStale() || isHeld())

  useEffect(() => {
    let controller = null // while a check runs
    let timer = null
    let failures = 0
    let due = 0

    // One check at a time, and none while the tab is hidden.
    const schedule = () => {
      clearTimeout(timer)
      if (controller || document.visibilityState === 'hidden') return
      timer = setTimeout(load, Math.min(Math.max(0, due - Date.now()), SLEEPER_REFRESH_MS))
    }

    const load = () => {
      controller = new AbortController()
      const { signal } = controller

      fetchSleeperSummary({
        signal,
        // Longer after each failure, so a link too slow for the first limit still gets there.
        timeoutMs: Math.min(REQUEST_TIMEOUT_MS * 2 ** failures, RETRY_MAX_MS),
        known: readCache() ?? undefined,
        // The finished weeks follow, and only the whole of it is saved.
        onScore: (next) => {
          if (signal.aborted) return
          setSummary(next)
          setError(null)
          setLoading(false)
        },
      })
        .then((next) => {
          if (signal.aborted) return
          setSummary(next)
          setError(null)
          writeCache(next)
          failures = 0
          due = (next?.fetchedAt ?? Date.now()) + SLEEPER_REFRESH_MS
        })
        .catch((reason) => {
          if (signal.aborted) return
          setError(reason?.message || UNAVAILABLE)
          const wait = Math.max(Math.min(RETRY_MS * 2 ** failures, RETRY_MAX_MS), reason?.waitMs ?? 0)
          due = Date.now() + Math.min(wait, SLEEPER_REFRESH_MS)
          if (reason?.waitMs) heldUntil = due
          failures += 1
        })
        .finally(() => {
          if (signal.aborted) return
          controller = null
          setLoading(false)
          setSettled(true)
          schedule()
        })
    }

    // The connection is back, so what failed is worth another try at once.
    const handleOnline = () => {
      if (!failures) return
      controller?.abort()
      controller = null
      failures = 0
      due = isHeld() ? heldUntil : 0
      schedule()
    }

    if (isStale() && !isHeld()) {
      load()
    } else {
      // A fresh cached result is already on screen (and `loading` started false).
      due = isStale() ? heldUntil : readCache().fetchedAt + SLEEPER_REFRESH_MS
      schedule()
    }
    // Coming back to a tab that was hidden past a check: catch up right away.
    document.addEventListener('visibilitychange', schedule)
    window.addEventListener('online', handleOnline)

    return () => {
      controller?.abort()
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
      window.removeEventListener('online', handleOnline)
    }
  }, [])

  return { summary, loading, settled, error, lastUpdated: summary?.fetchedAt ?? null }
}
