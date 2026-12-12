import { useState, useEffect, useCallback } from 'react'
import { motion } from 'motion/react'
import {
  BookOpen,
  Circle,
  MapPin,
  Sun,
  Cloud,
  CloudMoon,
  CloudRain,
  Moon,
  Snowflake,
  CloudLightning,
  CloudFog,
} from 'lucide-react'
import status from '../data/status.json'
import useCurrentRead from '../lib/currentRead'
import RouteLink from './RouteLink'
import useWeather from '../hooks/useWeather'
import { EASE_OUT } from '../lib/motion'
import { sunPhase } from '../lib/sun'
import useGameDay, { gameDayStatus, useNextGame } from '../lib/gameDay'

// { label, at }: the time there, and when it was read (for the sun). Empty in the
// prerendered HTML: a build-time clock would be wrong for every visitor.
function useLocalTime(timezone) {
  const read = useCallback(() => {
    const now = new Date()
    return {
      label: now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: timezone }),
      at: now.getTime(),
    }
  }, [timezone])

  const [time, setTime] = useState(() => (typeof window === 'undefined' ? { label: '', at: null } : read()))

  useEffect(() => {
    const id = setInterval(() => setTime(read()), 30_000)
    return () => clearInterval(id)
  }, [read])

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

// After sunset a clear sky is a moon, and a cloudy one a cloud with a moon.
const nightIconMap = { Clear: Moon, Clouds: CloudMoon }

// The corner's link: the book's card in /room when it's on the shelf, otherwise its
// Hardcover page (a new tab), otherwise no link at all.
function ReadLink({ read, onNavigate, className, children }) {
  if (read.id) {
    return (
      <RouteLink to="room" hash={read.id} onNavigate={onNavigate} className={className}>
        {children}
      </RouteLink>
    )
  }
  if (read.url) {
    return (
      <a href={read.url} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
        <span className="sr-only"> (on Hardcover, opens in a new tab)</span>
      </a>
    )
  }
  return <span className={className}>{children}</span>
}

export default function StatusCorner({ onNavigate, enterDelay = 1.6, animate: shouldAnimate = true }) {
  const time = useLocalTime(status.location.timezone)
  // Hardcover's current book (status.json's until it answers); see lib/currentRead.js.
  const read = useCurrentRead()
  const weather = useWeather()
  const { temp, condition } = weather
  const night = time.at != null && sunPhase(weather, time.at)?.up === false
  const game = useGameDay()
  const nextGame = useNextGame()

  const WeatherIcon = condition
    ? ((night && nightIconMap[condition]) || weatherIconMap[condition] || MapPin)
    : MapPin


  const transition = shouldAnimate ? {
    delay: enterDelay,
    duration: 0.5,
    ease: EASE_OUT,
  } : { duration: 0 }

  const initialState = shouldAnimate ? { opacity: 0, y: 12 } : false

  return (
    <>
      {/* Book info — bottom left. The book comes from Hardcover (useCurrentRead); one on
          the shelf in room.js links to its card there (/room#<id>). Text is --color-text-secondary at
          full opacity: that token only just clears 4.5:1, so fading it fails contrast. The corner stays click-through;
          only the link takes the pointer. -m-2/p-2 widen its target without moving it.
          Hardcover titles can be long (subtitle included) and author lists too, so the title
          stops at two lines and the authors at one (the full text stays in the link's name):
          in the stacked layout the corner must stay under ~96px or the nav covers it.
          Each corner gets at most half the width less 3rem, so at 640px they don't meet. */}
      {read && (
        <motion.div
          className="status-corner fixed bottom-10 left-8 hidden sm:flex max-w-[min(20rem,50vw_-_3rem)] pointer-events-none select-none"
          initial={initialState}
          animate={{ opacity: 1, y: 0 }}
          transition={transition}
        >
          <ReadLink
            read={read}
            onNavigate={onNavigate}
            className="group pointer-events-auto -m-2 flex min-w-48 flex-col items-start gap-1.5 rounded-lg p-2"
          >
            <span
              className="uppercase tracking-[0.2em] font-light"
              style={{ fontSize: 'calc(var(--status-size) * .75)', color: 'var(--color-text-secondary)' }}
            >
              currently reading
            </span>
            <span
              className="flex items-start gap-2 text-left"
              style={{ fontSize: 'var(--status-size)', color: 'var(--color-text-secondary)' }}
            >
              <BookOpen size={13} strokeWidth={1.5} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="line-clamp-2 font-medium text-(--color-text) opacity-80 transition-[color,opacity] duration-200 group-hover:text-(--color-accent) group-hover:opacity-100 group-focus-visible:text-(--color-accent) group-focus-visible:opacity-100">
                  {read.title}
                </span>
                {read.by && <span className="truncate">&mdash; {read.by}</span>}
              </span>
            </span>
            {read.progress != null && (
              <span className="w-full mt-1 flex items-center gap-2">
                <span
                  className="flex-1 h-[3px] rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--color-border)' }}
                  aria-hidden="true"
                >
                  <span
                    className="block h-full rounded-full opacity-60 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                    style={{ width: `${read.progress}%`, backgroundColor: 'var(--color-accent)' }}
                  />
                </span>
                <span style={{ fontSize: 'calc(var(--status-size) * .75)', color: 'var(--color-text-secondary)' }}>
                  {read.progress}%
                </span>
              </span>
            )}
          </ReadLink>
        </motion.div>
      )}

      {/* Status + location/weather — bottom right */}
      <motion.div
        className="status-corner fixed bottom-10 right-8 hidden sm:flex flex-col items-end gap-1.5 max-w-[min(20rem,50vw_-_3rem)] pointer-events-none select-none"
        initial={initialState}
        animate={{ opacity: 1, y: 0 }}
        transition={transition}
      >
        <span
          className="flex items-center gap-2 text-right"
          style={{ fontSize: 'var(--status-size)', color: 'var(--color-text-secondary)' }}
        >
          {/* In the season (lib/gameDay.js) the status waits for the next Seahawks game, and
              says "watching" while one is on (the circle fills). */}
          <Circle size={12} strokeWidth={1.5} className="shrink-0" fill={game?.status === 'in_game' ? 'currentColor' : 'none'} aria-hidden="true" />
          <span className="truncate">{gameDayStatus(game, nextGame) ?? status.status}</span>
        </span>
        <span
          className="flex items-center gap-2 text-right"
          style={{ fontSize: 'var(--status-size)', color: 'var(--color-text-secondary)' }}
        >
          <WeatherIcon size={12} strokeWidth={1.5} className="shrink-0" />
          {/* The line is right-aligned, so the temperature arriving would push its start left:
              its slot is held (invisible) while the weather loads. If the weather fails, the
              slot goes, rather than leaving a gap for good. */}
          <span className="shrink-0 tabular-nums">
            {status.location.city}
            {' · '}
            {(temp != null || weather.loading) && (
              <span className={temp == null ? 'invisible' : undefined} aria-hidden={temp == null ? 'true' : undefined}>
                {temp ?? 40}°F ·{' '}
              </span>
            )}
            {time.label}
          </span>
        </span>
      </motion.div>
    </>
  )
}
