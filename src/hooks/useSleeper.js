import { useEffect, useState } from 'react'
import {
  REQUEST_TIMEOUT_MS, fetchSleeperSummary, isSleeperHeld, sleeperHeldUntil,
} from '../lib/sleeper'

// v5: how each finished week's games went. Bump when the summary shape changes.
const CACHE_KEY = 'sleeper_summary_v5'
export const SLEEPER_REFRESH_MS = 3 * 60 * 1000
// After a failure: this, then twice as long each time, up to a minute. An outage at Sleeper's end
// tells the browser nothing when it's over, so the last wait is how late the score can be.
const RETRY_MS = 2000
const RETRY_MAX_MS = 60 * 1000
// When the connection comes back during a check, how long that check has left to finish, and how
// long before a connection that keeps coming and going can start another.
const ONLINE_GRACE_MS = 1000
const ONLINE_GAP_MS = 5000

const UNAVAILABLE = 'Sleeper is unavailable right now.'

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY)) ?? null
  } catch {
    return null
  }
}

function writeCache(summary) {
  try {
    if (summary) localStorage.setItem(CACHE_KEY, JSON.stringify(summary))
    else localStorage.removeItem(CACHE_KEY)
  } catch {
    // Storage full or unavailable: the card still renders, it just won't survive a reload.
  }
}

const isStale = () => Date.now() - (readCache()?.fetchedAt ?? 0) >= SLEEPER_REFRESH_MS

// Checks Sleeper every few minutes while the tab is visible (scores move during games), and
// sooner after a failure. The last good result is kept in localStorage and stays on screen if
// Sleeper fails. `settled`: this visit's first check is over (or wasn't needed), so what's shown
// isn't about to change.
export function useSleeper() {
  const [summary, setSummary] = useState(readCache)
  const [error, setError] = useState(() => (isStale() && isSleeperHeld() ? UNAVAILABLE : null))
  const [loading, setLoading] = useState(() => readCache() === null && !isSleeperHeld())
  const [settled, setSettled] = useState(() => !isStale() || isSleeperHeld())

  useEffect(() => {
    let controller = null // while a check runs
    let timer = null
    let failures = 0
    let due = 0
    let scored = false // whether the running check has given its score
    let restarting = false // whether another is to replace it once it's due
    let nextRestart = 0

    // One check at a time, and none while the tab is hidden.
    const schedule = () => {
      clearTimeout(timer)
      if ((controller && !restarting) || document.visibilityState === 'hidden') return
      timer = setTimeout(load, Math.min(Math.max(0, due - Date.now()), SLEEPER_REFRESH_MS))
    }

    const load = () => {
      controller?.abort()
      scored = false
      restarting = false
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
          scored = true
          restarting = false
          schedule()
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
          due = Math.max(Date.now() + Math.min(RETRY_MS * 2 ** failures, RETRY_MAX_MS), sleeperHeldUntil())
          failures += 1
        })
        .finally(() => {
          if (signal.aborted) return
          controller = null
          restarting = false
          setLoading(false)
          setSettled(true)
          schedule()
        })
    }

    // The connection is back, so what failed is worth another try at once, and a check without a
    // score yet may be waiting for an answer that was lost.
    const handleOnline = () => {
      if (restarting || (controller ? scored : !failures)) return
      const now = Date.now()
      failures = 0
      restarting = Boolean(controller)
      due = Math.max(restarting ? now + ONLINE_GRACE_MS : now, nextRestart, sleeperHeldUntil())
      nextRestart = due + ONLINE_GAP_MS
      schedule()
    }

    if (isStale() && !isSleeperHeld() && document.visibilityState !== 'hidden') {
      load()
    } else {
      // A fresh cached result is already on screen (and `loading` started false), or nobody is
      // looking yet.
      due = isStale() ? sleeperHeldUntil() : readCache().fetchedAt + SLEEPER_REFRESH_MS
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
