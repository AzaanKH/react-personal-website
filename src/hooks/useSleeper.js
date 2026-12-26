import { useEffect, useState } from 'react'
import { REQUEST_TIMEOUT_MS, fetchSleeperScore, fetchSleeperSummary } from '../lib/sleeper'

// v5: how each finished week's games went. Bump when the summary shape changes.
const CACHE_KEY = 'sleeper_summary_v5'
export const SLEEPER_REFRESH_MS = 3 * 60 * 1000
// After a failure: this, then twice as long each time, up to a minute. An outage at Sleeper's end
// tells the browser nothing when it's over, so the last wait is how late the score can be.
const RETRY_MS = 2000
const RETRY_MAX_MS = 60 * 1000

const UNAVAILABLE = 'Sleeper is unavailable right now.'

// Until when Sleeper asked to be left alone (429). Kept here so that closing football and opening
// it again doesn't ask sooner.
let heldUntil = 0
// The score asked for before football was opened, on its way or in: { at, score }. `score` is
// null once it's used or has failed.
let ahead = null
// Football opened meanwhile waits for it, so it gives up sooner.
const AHEAD_TIMEOUT_MS = 5000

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
const isHeld = () => Date.now() < heldUntil

export function resetSleeper() {
  heldUntil = 0
  ahead = null
}

// Asks for the score before football is opened, so it's there at once. useSleeper() takes it over,
// even half way. It's six requests most visitors never use, so: once per page load, never again
// after a failure, and only where there would be a wait, not where a saved score shows meanwhile.
export function prefetchSleeper() {
  const { saveData, effectiveType } = navigator.connection ?? {}
  if (ahead || readCache() || isHeld() || document.visibilityState === 'hidden') return
  if (saveData || /2g/.test(effectiveType) || navigator.onLine === false) return
  const mine = { at: Date.now(), score: fetchSleeperScore({ timeoutMs: AHEAD_TIMEOUT_MS }) }
  ahead = mine
  mine.score.then((found) => {
    if (found) mine.at = found.fetchedAt
  }, (reason) => {
    mine.score = null
    if (reason?.waitMs) heldUntil = Date.now() + reason.waitMs
  })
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
        ahead: (ahead && Date.now() - ahead.at < SLEEPER_REFRESH_MS && ahead.score) || undefined,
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
          if (ahead) ahead.score = null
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
