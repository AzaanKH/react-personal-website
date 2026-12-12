import { useState, useEffect } from 'react'

const CACHE_KEY = 'weather_cache'
const CACHE_TTL = 60 * 60 * 1000

function getCached() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const { data, timestamp } = JSON.parse(raw)
    if (!Number.isFinite(timestamp) || timestamp > Date.now() || Date.now() - timestamp >= CACHE_TTL) {
      localStorage.removeItem(CACHE_KEY)
      return null
    }
    return { data, timestamp }
  } catch {
    return null
  }
}

function setCache(data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ data, timestamp: Date.now() }))
  } catch {
    // localStorage may be unavailable or full; weather can still render without cache.
  }
}

// The scene, status line and Seattle window can all mount together.
let pending
function readWeather() {
  if (!pending) {
    pending = fetch('/.netlify/functions/weather', { signal: AbortSignal.timeout(10_000) })
      .then(res => {
        if (!res.ok) throw new Error(res.statusText)
        return res.json()
      })
      .then(data => {
        setCache(data)
        return data
      })
      .finally(() => { pending = null })
  }
  return pending
}

export default function useWeather() {
  const [initial] = useState(getCached)
  const [weather, setWeather] = useState(initial?.data)
  const [loading, setLoading] = useState(!initial)

  useEffect(() => {
    let cancelled = false
    let timer
    let due = initial ? initial.timestamp + CACHE_TTL : 0
    let refreshing = false

    // Sunrise and sunset run on the Seattle clock. Only the forecast needs a
    // network request, and an expired background tab can wait until it is seen.
    function schedule() {
      clearTimeout(timer)
      if (cancelled || refreshing || document.hidden) return
      const delay = due - Date.now()
      if (delay > 0) timer = setTimeout(schedule, delay)
      else refresh()
    }

    async function refresh() {
      refreshing = true
      // Another tab may have refreshed the cache while this one was hidden.
      const cached = getCached()
      let data
      try {
        data = cached ? cached.data : await readWeather()
      } catch {
        // Unavailable weather leaves the studio on the local calendar season.
      }
      if (cancelled) return
      setWeather(data)
      setLoading(false)
      refreshing = false
      due = (cached?.timestamp ?? Date.now()) + CACHE_TTL
      schedule()
    }

    document.addEventListener('visibilitychange', schedule)
    schedule()
    return () => {
      cancelled = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [initial])

  return weather ? { ...weather, loading } : { temp: null, condition: null, icon: null, text: null, loading }
}
