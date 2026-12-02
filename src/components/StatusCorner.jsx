import { useState, useEffect, useCallback } from 'react'
import { motion } from 'motion/react'
import {
  BookOpen,
  Circle,
  MapPin,
  Sun,
  Cloud,
  CloudRain,
  Snowflake,
  CloudLightning,
  CloudFog,
} from 'lucide-react'
import status from '../data/status.json'
import { CURRENT_READ } from '../data/room'
import RouteLink from './RouteLink'
import useWeather from '../hooks/useWeather'
import { EASE_OUT } from '../lib/motion'

function useLocalTime(timezone) {
  const format = useCallback(() =>
    new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: timezone,
    }), [timezone])

  // Empty in the prerendered HTML: a build-time clock would be wrong for every visitor.
  const [time, setTime] = useState(() => (typeof window === 'undefined' ? '' : format()))

  useEffect(() => {
    const id = setInterval(() => setTime(format()), 30_000)
    return () => clearInterval(id)
  }, [format])

  return time
}

const weatherIconMap = {
  Clear: Sun,
  Clouds: Cloud,
  Rain: CloudRain,
  Drizzle: CloudRain,
  Snow: Snowflake,
  Thunderstorm: CloudLightning,
  Mist: CloudFog,
  Fog: CloudFog,
  Haze: CloudFog,
  Smoke: CloudFog,
  Dust: CloudFog,
  Sand: CloudFog,
  Ash: CloudFog,
  Squall: CloudFog,
  Tornado: CloudFog,
}

export default function StatusCorner({ onNavigate, enterDelay = 1.6, animate: shouldAnimate = true }) {
  const time = useLocalTime(status.location.timezone)
  const { temp, condition } = useWeather()

  const WeatherIcon = condition ? (weatherIconMap[condition] || MapPin) : MapPin

  const locationParts = [status.location.city]
  if (temp != null) locationParts.push(`${temp}°F`)
  if (time) locationParts.push(time)
  const locationLine = locationParts.join(' · ')

  const transition = shouldAnimate ? {
    delay: enterDelay,
    duration: 0.5,
    ease: EASE_OUT,
  } : { duration: 0 }

  const initialState = shouldAnimate ? { opacity: 0, y: 12 } : false

  return (
    <>
      {/* Book info — bottom left. The book and its authors come from the shelf in room.js;
          the corner links to its card there (/room#<id>). The corner stays click-through;
          only the link takes the pointer. -m-2/p-2 widen its target without moving it. */}
      {CURRENT_READ && (
        <motion.div
          className="status-corner fixed bottom-10 left-8 hidden sm:flex max-w-[20rem] pointer-events-none select-none"
          initial={initialState}
          animate={{ opacity: 1, y: 0 }}
          transition={transition}
        >
          <RouteLink
            to="room"
            hash={CURRENT_READ.id}
            onNavigate={onNavigate}
            className="group pointer-events-auto -m-2 flex flex-col items-start gap-1.5 rounded-lg p-2"
          >
            <span
              className="uppercase tracking-[0.2em] font-light opacity-70 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
              style={{ fontSize: '0.6rem', color: 'var(--color-text-secondary)' }}
            >
              currently reading
            </span>
            <span
              className="flex items-start gap-2 text-left"
              style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}
            >
              <BookOpen size={13} strokeWidth={1.5} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span className="flex flex-col leading-tight">
                <span className="font-medium text-[var(--color-text)] opacity-70 transition-[color,opacity] duration-200 group-hover:text-[var(--color-accent)] group-hover:opacity-100 group-focus-visible:text-[var(--color-accent)] group-focus-visible:opacity-100">
                  {CURRENT_READ.title}
                </span>
                <span className="opacity-60">&mdash; {CURRENT_READ.by}</span>
              </span>
            </span>
            {CURRENT_READ.progress != null && (
              <span className="w-full mt-1 flex items-center gap-2">
                <span
                  className="flex-1 h-[3px] rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--color-border)' }}
                  aria-hidden="true"
                >
                  <span
                    className="block h-full rounded-full opacity-60 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                    style={{ width: `${CURRENT_READ.progress}%`, backgroundColor: 'var(--color-accent)' }}
                  />
                </span>
                <span
                  className="opacity-60"
                  style={{ fontSize: '0.6rem', color: 'var(--color-text-secondary)' }}
                >
                  {CURRENT_READ.progress}%
                </span>
              </span>
            )}
          </RouteLink>
        </motion.div>
      )}

      {/* Status + location/weather — bottom right */}
      <motion.div
        className="status-corner fixed bottom-10 right-8 hidden sm:flex flex-col items-end gap-1.5 max-w-[20rem] pointer-events-none select-none"
        initial={initialState}
        animate={{ opacity: 1, y: 0 }}
        transition={transition}
      >
        <span
          className="flex items-center gap-2 text-right"
          style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', opacity: 0.7 }}
        >
          <Circle size={12} strokeWidth={1.5} className="shrink-0" />
          <span className="truncate">{status.status}</span>
        </span>
        <span
          className="flex items-center gap-2 text-right"
          style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', opacity: 0.7 }}
        >
          <WeatherIcon size={12} strokeWidth={1.5} className="shrink-0" />
          <span className="shrink-0">{locationLine}</span>
        </span>
      </motion.div>
    </>
  )
}
