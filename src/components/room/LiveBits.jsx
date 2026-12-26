import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { m, useReducedMotion } from 'motion/react'
import useWeather from '../../hooks/useWeather'
import { useSteamData } from '../../hooks/useSteamData'
import { findSecret } from '../../lib/roomSecrets'
import { formatHours, steamHeader, tileSources } from '../../lib/posters'
import { gameObject } from '../../data/room'
import { useSeattleClock } from '../../lib/seattleTime'
import { sunLabel, sunPhase } from '../../lib/sun'

// Azaan's own photos from Kerry Park, cropped 3:2 from the full-size originals.
const PHOTOS = [
  { id: 'kerry-park-skyline', label: 'the skyline at night' },
  { id: 'kerry-park-holiday', label: 'the skyline with the Needle’s holiday lights' },
  { id: 'kerry-park-closeup', label: 'a close-up of the Space Needle’s holiday lights' },
]
const WIDTHS = [800, 1200, 1800, 2400]
const srcSet = (base, ext) => WIDTHS.map((w) => `${base}-${w}.${ext} ${w}w`).join(', ')

// The view from Kerry Park, shown as shot (no fake daylight on a night photo). December
// opens on the holiday shot. Clicking looks again (the next photo), which finds a secret.
// The caption keeps Seattle's time, the next sunrise or sunset, and Bellevue's weather.
export function SeattleWindow({ className = '', compact = false, phone = false }) {
  const now = useSeattleClock()
  const weather = useWeather()
  const sun = now ? sunLabel(sunPhase(weather, now.at), now.at) : null
  const [looks, setLooks] = useState(() => typeof window === 'undefined' ? 0 : window.history.state?.roomPhoto ?? 0)
  const start = now?.month === 12 ? 1 : 0
  const photo = PHOTOS[(start + looks) % PHOTOS.length]
  const sizes = compact ? '(min-width: 761px) min(44vw, 1024px), 90vw' : '(min-width: 1024px) 720px, 90vw'
  const base = `/room/${photo.id}`

  const swap = () => {
    const next = (looks + 1) % PHOTOS.length
    window.history.replaceState({ ...window.history.state, roomPhoto: next }, '')
    setLooks(next)
    findSecret('window')
  }

  return (
    <figure className={`room-window ${className}`}>
      <button type="button" className="room-window-pane" onClick={swap}
        aria-label={phone ? `Next photo from Kerry Park, Seattle. Currently showing ${photo.label}.` : `The view from Kerry Park, Seattle: ${photo.label}. Click to look again.`}>
        <picture>
          <source type="image/avif" srcSet={srcSet(base, 'avif')} sizes={sizes} />
          <source type="image/webp" srcSet={srcSet(base, 'webp')} sizes={sizes} />
          <img src={`${base}-1200.jpg`} alt="" width="2400" height="1600" loading="lazy" decoding="async" draggable="false" />
        </picture>
        {phone ? (
          <span className="mobile-photo-next" aria-hidden="true">Next photo <ArrowRight size={16} /></span>
        ) : <span className="room-window-mullion" aria-hidden="true" />}
      </button>
      <figcaption className="room-window-caption">
        {phone && <strong>Kerry Park, Seattle</strong>}
        <span>{now ? `${now.label} in Seattle` : 'Seattle'}{sun && ` · ${sun}`}</span>
        {weather.temp != null && <span>{Math.round(weather.temp)}°F in Bellevue · {weather.text}</span>}
      </figcaption>
    </figure>
  )
}

// Covers are 88 to 112px wide. On most 3x phones that's within a few pixels of IGDB's 264px
// file, so 88 is claimed there to get it. On wider ones it looked soft: 130 gets a 3x screen
// the 528px file, in Chrome too, which rounds down, and leaves a 2x one with the small file.
const COVER_SIZES = '(min-width: 410px) 130px, 88px'

// A cover with a fallback (Steam's portrait art is missing for some games).
export function Cover({ src, fallbackSrc, small, className = '' }) {
  const [failures, setFailures] = useState(0)
  const sources = tileSources({ src, small, fallbackSrc }, COVER_SIZES)
  // The last one stays if it fails too.
  const { isFallback, ...source } = sources[Math.min(failures, sources.length - 1)] ?? {}
  if (!source.src) return <span className={`room-cover-blank ${className}`} aria-hidden="true" />
  return (
    <img
      {...source}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      draggable="false"
      className={`${className} ${isFallback ? 'is-fallback' : ''}`}
      onError={() => setFailures((count) => count + 1)}
    />
  )
}

// Pops a row of covers in, one after another.
export function GameShelf({ games, onOpen, label }) {
  const reducedMotion = useReducedMotion()
  return (
    <ul className="room-shelf-games" aria-label={label}>
      {games.map((game, i) => (
        <m.li
          key={game.id}
          initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', duration: 0.45, bounce: 0.25, delay: reducedMotion ? 0 : 0.05 + i * 0.06 }}
        >
          <button type="button" className="room-game" data-game={game.id} onClick={() => onOpen(game)}>
            <Cover key={`${game.stage.src}|${game.stage.fallbackSrc}`} src={game.stage.src}
              fallbackSrc={game.stage.fallbackSrc} small={game.stage.small} className={game.stage.credit === 'igdb' ? 'is-igdb' : ''} />
            <span className="room-game-title">{game.title}</span>
            {game.meta && <span className="room-game-meta">{game.meta}</span>}
          </button>
        </m.li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------------
// A live Steam session wins even if it isn't in the recent-games response yet.
const STEAM_ENDPOINTS = ['profile', 'recent']

export function SteamStatus({ onOpen }) {
  const { steamData: { profile, recentGames = [] } } = useSteamData(STEAM_ENDPOINTS)
  const live = profile?.gameextrainfo
  const game = live ? recentGames.find(item => String(item.appid) === String(profile.gameid)) : recentGames[0]
  const title = live || game?.name
  if (!title) return null
  const appid = live ? Number(profile.gameid) : game.appid
  const art = (live && profile.gameart) || game?.art
  const details = (
    <>
      {appid > 0 && <img src={art?.header ?? steamHeader(appid)} alt="" onError={e => { e.currentTarget.hidden = true }} />}
      <span>
        <span className="shelf-kicker">{live ? 'Now playing' : 'Recently played'} · Steam</span>
        <strong>{title}</strong>
        {game?.playtime_2weeks > 0 && <small>{formatHours(game.playtime_2weeks)} in the last two weeks</small>}
      </span>
    </>
  )
  if (!appid) return <div className="desk-activity">{details}</div>
  return (
    <button type="button" className="desk-activity" aria-haspopup="dialog"
      onClick={() => onOpen(gameObject({ title, appid, art, platform: 'steam',
        minutes2w: game?.playtime_2weeks, minutesTotal: game?.playtime_forever }))}>
      {details}
      <ArrowRight size={17} aria-hidden="true" />
    </button>
  )
}
