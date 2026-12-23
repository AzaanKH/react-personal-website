import { useEffect, useState } from 'react'
import { fetchSleeperSummary } from '../lib/sleeper'

// v5: how each finished week's games went. Bump when the summary shape changes.
const CACHE_KEY = 'sleeper_summary_v5'
export const SLEEPER_REFRESH_MS = 3 * 60 * 1000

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

// Polls Sleeper every few minutes while the tab is visible (scores move during games).
// The last good result is kept in localStorage and stays on screen if Sleeper fails. `settled`:
// this visit's first check is over (or wasn't needed), so what's shown isn't about to change.
export function useSleeper() {
  const [summary, setSummary] = useState(readCache)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(() => readCache() === null)
  const [settled, setSettled] = useState(() => !isStale())

  useEffect(() => {
    let controller = null

    const load = () => {
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller

      fetchSleeperSummary({
        signal,
        known: readCache() ?? undefined,
        // The finished weeks follow, and only the whole of it is saved.
        onScore: (next) => {
          if (signal.aborted) return
          setSummary(next)
          setLoading(false)
        },
      })
        .then((next) => {
          if (signal.aborted) return
          setSummary(next)
          setError(null)
          writeCache(next)
        })
        .catch((reason) => {
          if (signal.aborted) return
          setError(reason?.message || 'Sleeper is unavailable right now.')
        })
        .finally(() => {
          if (signal.aborted) return
          setLoading(false)
          setSettled(true)
        })
    }

    // A fresh cached result is already on screen (and `loading` started false).
    if (isStale()) load()

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, SLEEPER_REFRESH_MS)

    // Coming back to a tab that was hidden past a refresh: catch up right away.
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isStale()) load()
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      controller?.abort()
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  return { summary, loading, settled, error, lastUpdated: summary?.fetchedAt ?? null }
}
