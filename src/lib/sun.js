// Sunrise and sunset over Seattle, from the weather function (Open-Meteo's daily
// sunrise/sunset for today and tomorrow, as epoch ms). Used by the window caption,
// Home's weather icon (a moon at night), and the lamp in the 3D room.

const SEATTLE = 'America/Los_Angeles'
// Within this long of a sunrise or sunset, the caption counts down instead.
const SOON_MS = 90 * 60 * 1000

// { up, next: 'sunrise' | 'sunset', at } for `now`, or null without usable times (an old
// cached weather response, or one more than a day stale).
export function sunPhase(weather, now) {
  const events = [
    ...(weather?.sunrise ?? []).map((at) => ({ next: 'sunrise', at })),
    ...(weather?.sunset ?? []).map((at) => ({ next: 'sunset', at })),
  ]
    .filter(({ at }) => Number.isFinite(at))
    .sort((a, b) => a.at - b.at)
  const upcoming = events.find(({ at }) => at > now)
  if (!upcoming) return null
  return { up: upcoming.next === 'sunset', next: upcoming.next, at: upcoming.at }
}

const clock = (at) => new Intl.DateTimeFormat('en-US', { timeZone: SEATTLE, hour: 'numeric', minute: '2-digit' }).format(at)

// "Sunset in 42 min", "Sunset at 4:19 PM", "Sunrise at 7:41 AM".
export function sunLabel(phase, now) {
  if (!phase) return null
  const name = phase.next === 'sunset' ? 'Sunset' : 'Sunrise'
  const left = phase.at - now
  if (left <= SOON_MS) return `${name} in ${Math.max(1, Math.round(left / 60_000))} min`
  return `${name} at ${clock(phase.at)}`
}
