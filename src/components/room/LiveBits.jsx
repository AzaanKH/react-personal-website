import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import useWeather from '../../hooks/useWeather'
import { useSteamData } from '../../hooks/useSteamData'
import { useSleeper } from '../../hooks/useSleeper'
import { matchupResult } from '../../lib/sleeper'
import { findSecret } from '../../lib/roomSecrets'
import { formatHours } from '../../lib/posters'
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
  const [looks, setLooks] = useState(0)
  const start = now?.month === 12 ? 1 : 0
  const photo = PHOTOS[(start + looks) % PHOTOS.length]
  const sizes = compact ? '(min-width: 761px) min(44vw, 1024px), 90vw' : '(min-width: 1024px) 720px, 90vw'
  const base = `/room/${photo.id}`

  const swap = () => {
    setLooks((value) => value + 1)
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
        {weather.temp != null && <span>{Math.round(weather.temp)}° in Bellevue · {weather.text}</span>}
      </figcaption>
    </figure>
  )
}

// A cover with a fallback (Steam's portrait art is missing for some games).
export function Cover({ src, fallbackSrc, className = '' }) {
  const [failed, setFailed] = useState(false)
  const url = failed ? fallbackSrc : src
  if (!url) return <span className={`room-cover-blank ${className}`} aria-hidden="true" />
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      draggable="false"
      className={`${className} ${failed ? 'is-fallback' : ''}`}
      onError={() => !failed && fallbackSrc && setFailed(true)}
    />
  )
}

// Pops a row of covers in, one after another.
export function GameShelf({ games, onOpen, label }) {
  const reducedMotion = useReducedMotion()
  return (
    <ul className="room-shelf-games" aria-label={label}>
      {games.map((game, i) => (
        <motion.li
          key={game.id}
          initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', duration: 0.45, bounce: 0.25, delay: reducedMotion ? 0 : 0.05 + i * 0.06 }}
        >
          <button type="button" className="room-game" onClick={() => onOpen(game)}>
            <Cover key={`${game.stage.src}|${game.stage.fallbackSrc}`} src={game.stage.src} fallbackSrc={game.stage.fallbackSrc} />
            <span className="room-game-title">{game.title}</span>
            {game.meta && <span className="room-game-meta">{game.meta}</span>}
          </button>
        </motion.li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------------
// On the TV: what Steam says I'm playing now, and what I've played in the last two weeks.
// Each one opens its own card.

const STEAM_ENDPOINTS = ['profile', 'recent']

export function RecentlyPlayed({ onOpen, limit = 4 }) {
  const { steamData, loading } = useSteamData(STEAM_ENDPOINTS)
  const playing = steamData.profile?.gameextrainfo
  const games = (steamData.recentGames ?? []).slice(0, limit).map((game) => ({
    ...gameObject({ title: game.name, appid: game.appid, art: game.art, platform: 'steam', minutes2w: game.playtime_2weeks, minutesTotal: game.playtime_forever }),
    meta: game.playtime_2weeks ? `${formatHours(game.playtime_2weeks)} in 2 weeks` : null,
  }))
  return (
    <div className="room-recent" aria-live="polite">
      <p className="room-label">
        {playing ? (
          <>
            <span className="room-live-dot" aria-hidden="true" />
            Playing now · {playing}
          </>
        ) : 'Played recently'}
      </p>
      {games.length > 0 ? (
        <GameShelf games={games} onOpen={onOpen} label="Played recently on Steam" />
      ) : (
        <p className="room-now-meta">{loading ? 'Checking Steam…' : 'Nothing on Steam in the last two weeks.'}</p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------------
// This week's fantasy score. Opponents are a score only (see CLAUDE.md, Sleeper).

export function ScoreBug() {
  const { summary } = useSleeper()
  if (!summary) return null
  const { matchup, record } = summary
  const recordText = `${record.wins}–${record.losses}${record.ties ? `–${record.ties}` : ''}`
  if (!matchup) {
    return (
      <div className="room-score">
        <p className="room-label">Fantasy football</p>
        <p className="room-score-line">{summary.season} record {recordText}</p>
      </div>
    )
  }
  const result = matchupResult(matchup)
  const fmt = (value) => (value == null ? '–' : value.toFixed(1))
  return (
    <div className="room-score">
      <p className="room-label">Fantasy · week {matchup.week}{result ? ` · ${result === 'won' ? 'Won' : result === 'lost' ? 'Lost' : 'Tied'}` : ''}</p>
      <p className="room-score-line">
        <span>Me {fmt(matchup.myPoints)}</span>
        <span className="room-score-vs">vs</span>
        <span>{fmt(matchup.opponentPoints)}</span>
      </p>
      <p className="room-now-meta">Record {recordText}</p>
    </div>
  )
}
