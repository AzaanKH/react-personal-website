import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useSteamData } from '../../hooks/useSteamData'
import { PLATFORM_LABELS, formatHours, gamePoster, steamArt, steamHeader, steamStoreUrl } from '../../lib/posters'
import { gameObject } from '../../data/room'
import interests from '../../data/interests.json'
import PosterCard, { PosterShelf } from './PosterCard'
import Section, { UpdatedAt } from './Section'

const ENDPOINTS = ['profile', 'recent', 'games']
const SHELF_SIZE = 6

function SteamPoster({ game, meta, onOpen }) {
  const open = () =>
    onOpen(gameObject({ title: game.name, appid: game.appid, art: game.art, platform: 'steam', minutes2w: game.playtime_2weeks, minutesTotal: game.playtime_forever }))
  const art = steamArt(game.appid, game.art)
  return (
    <PosterCard
      // Keyed by URL: cached data without `art` may have failed to the text tile, and
      // fresh art for the same game must get a new try.
      key={`${art.src}|${art.fallbackSrc}`}
      title={game.name}
      {...art}
      href={steamStoreUrl(game.appid)}
      onOpen={open}
      meta={meta}
    />
  )
}

// Plain wrapping: paragraphs here are `pretty`, which can take a line more than the same words
// need, so the reserved copy couldn't promise enough of them.
const STATUS_CLASSES = 'text-wrap leading-[1.2]'
// Very large text on a small phone leaves no room for the two side by side.
const ROW_CLASSES = 'flex flex-col items-start gap-x-3 gap-y-1 [grid-area:1/1] @[12rem]:flex-row @[12rem]:items-center'
const REFRESH_CLASSES = 'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 uppercase tracking-[0.12em]'

// On one line with the title (@sm), a narrow section has no room for the time beside the notice.
function UpdateStatus({ timestamp, failed }) {
  if (!failed) return <UpdatedAt timestamp={timestamp} dated />
  return (
    <>
      <span className="@sm:hidden @md:inline"><UpdatedAt timestamp={timestamp} dated /> · </span>
      Some Steam data could not be loaded.
    </>
  )
}

// Unseen copies of the longest status, beside a button's width. They share the real one's
// grid cell, so the header is as tall as the longest needs whatever it says, at any text
// size. 12:48 and 28 are wide digits, and the spacing is a margin on top.
function ReservedStatus() {
  return [new Date().setHours(0, 48), new Date(2000, 8, 28)].map((timestamp, index) => (
    <div key={index} aria-hidden="true" className={`invisible ${ROW_CLASSES}`}>
      <span className={`${STATUS_CLASSES} tracking-[0.02em]`}><UpdateStatus timestamp={timestamp} failed /></span>
      <span className={REFRESH_CLASSES}><RefreshCw size={12} />Refresh</span>
    </div>
  ))
}

function NowPlaying({ player }) {
  return (
    <div className="hairline-card mb-10 flex items-center gap-5 p-4 sm:p-5">
      {player.gameid && (
        <img
          src={player.gameart?.header ?? steamHeader(player.gameid)}
          alt=""
          className="hidden h-16 w-auto rounded-md object-cover sm:block"
          onError={(event) => { event.currentTarget.hidden = true }}
        />
      )}
      <div className="min-w-0">
        <p className="mb-1.5 flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em]" style={{ color: 'var(--color-accent)' }}>
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ backgroundColor: 'var(--color-accent)' }} />
            <span className="relative inline-flex h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--color-accent)' }} />
          </span>
          Now playing
        </p>
        <p className="display-heading truncate text-3xl" style={{ color: 'var(--color-text)' }}>
          {player.gameextrainfo}
        </p>
      </div>
    </div>
  )
}

// Steam counts non-game apps (e.g. Wallpaper Engine) as played; interests.json lists
// the ones to leave out. Titles there are only for whoever edits the file.
const HIDDEN = new Set((interests.hideFromMostPlayed ?? []).map((app) => app.appid))

// The games each Steam shelf draws.
const shelvesOf = ({ recentGames = [], gameLibrary = [] }) => ({
  recent: recentGames.slice(0, SHELF_SIZE),
  mostPlayed: gameLibrary
    .filter((game) => game.playtime_forever > 0 && !HIDDEN.has(game.appid))
    .sort((a, b) => b.playtime_forever - a.playtime_forever)
    .slice(0, SHELF_SIZE),
})

export default function GamingSection({ onOpen, compact, pcOnly = false }) {
  const favorites = pcOnly ? interests.games.filter(game => ['pc', 'steam'].includes(game.platform)) : interests.games
  const { steamData, loading, error, refreshing, partialFailure, lastUpdated, refetch } = useSteamData(ENDPOINTS, { showExpired: true })
  const player = steamData.profile
  const library = steamData.gameLibrary ?? []
  const latest = shelvesOf(steamData)
  // Shelves saved on an earlier visit show while the new answers load, and keep their height
  // when those land. Both or neither: a shelf that wasn't there would push the rest down.
  const [saved] = useState(() => (loading && latest.recent.length && latest.mostPlayed.length ? { ...latest, lastUpdated } : null))
  const waiting = loading && !saved
  // A saved shelf stays as it is if nothing replaces it, or if the visitor used it before the
  // answers landed: swapping its games would drop keyboard focus. Refresh lets go of it.
  const [used, setUsed] = useState({})
  const keeps = (shelf) => saved && (used[shelf] || !latest[shelf].length)
  const recentGames = keeps('recent') ? saved.recent : latest.recent
  const mostPlayed = keeps('mostPlayed') ? saved.mostPlayed : latest.mostPlayed
  const updated = keeps('recent') || keeps('mostPlayed') ? saved.lastUpdated : lastUpdated
  const holding = (shelf) => {
    const use = loading && !used[shelf] ? () => setUsed((previous) => ({ ...previous, [shelf]: true })) : undefined
    return { heldCount: saved?.[shelf].length, onFocusCapture: use, onClickCapture: use }
  }
  const libraryMinutes = new Map(library.map((game) => [game.appid, game.playtime_forever]))

  return (
    <Section
      id="gaming"
      title="Video games"
      steady
      aside={
        !waiting && (
          <div className="grid w-full grid-cols-1 items-center text-xs @sm:w-auto" style={{ color: 'var(--color-text-secondary)' }}>
            <ReservedStatus />
            <div className={`justify-self-start @sm:justify-self-end ${ROW_CLASSES}`}>
              <p role="status" aria-live="polite" className={STATUS_CLASSES}>
                {refreshing ? 'Refreshing Steam data…' : <UpdateStatus timestamp={updated} failed={partialFailure} />}
              </p>
              <button
                type="button"
                onClick={() => { setUsed({}); refetch() }}
                disabled={refreshing}
                className={`hover-text cursor-pointer disabled:cursor-default disabled:opacity-60 ${REFRESH_CLASSES}`}
                style={{ borderColor: 'var(--color-border)' }}
              >
                <RefreshCw size={12} strokeWidth={1.6} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
                Refresh
              </button>
            </div>
          </div>
        )
      }
    >
      {player?.gameextrainfo && <NowPlaying player={player} />}

      {waiting ? (
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6" aria-busy="true" aria-label="Loading Steam data">
          {Array.from({ length: SHELF_SIZE }, (_, i) => (
            <div key={i} className="animate-pulse rounded-[10px]" style={{ aspectRatio: '2 / 3', backgroundColor: 'var(--color-border-subtle)' }} />
          ))}
        </div>
      ) : error ? (
        <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
          Steam data is unavailable right now.
        </p>
      ) : (
        <>
          {recentGames.length > 0 && (
            <PosterShelf
              compact={compact}
              title="Recently played"
              // Unseen, not gone, beside games saved without their hours: nothing moves.
              description={<span className={recentGames.some((game) => game.playtime_2weeks != null) ? '' : 'invisible'}>Last two weeks</span>}
              level={4}
              {...holding('recent')}
            >
              {recentGames.map((game) => (
                <SteamPoster key={game.appid} game={game} meta={formatHours(game.playtime_2weeks)} onOpen={onOpen} />
              ))}
            </PosterShelf>
          )}
          {mostPlayed.length > 0 && (
            <PosterShelf compact={compact} title="Most played" description="All time on Steam" level={4} {...holding('mostPlayed')}>
              {mostPlayed.map((game) => (
                <SteamPoster key={game.appid} game={game} meta={formatHours(game.playtime_forever)} onOpen={onOpen} />
              ))}
            </PosterShelf>
          )}
        </>
      )}

      {favorites.length > 0 && (
        <PosterShelf
          compact={compact}
          title="Favorites"
          description={pcOnly ? 'On PC' : 'Across every platform'}
          level={4}
          rotate
          reverse
          footer={
            favorites.some((game) => !game.appid) && (
              <p className="mt-6 text-[0.7rem]" style={{ color: 'var(--color-text-secondary)' }}>
                Non-Steam covers from <a className="hover-accent underline" href="https://www.igdb.com" target="_blank" rel="noopener noreferrer">IGDB</a>.
              </p>
            )
          }
        >
          {favorites.map((game) => {
            // Steam hours stay live; other platforms use the number typed into the data file.
            const minutes = game.appid ? libraryMinutes.get(game.appid) : game.hours * 60
            return (
              <PosterCard
                key={game.appid ?? game.igdbId}
                title={game.title}
                {...gamePoster(game)}
                href={game.appid ? steamStoreUrl(game.appid) : game.url}
                onOpen={() => onOpen(gameObject({ ...game, minutesTotal: minutes }))}
                badge={PLATFORM_LABELS[game.platform] ?? game.platform}
                meta={formatHours(minutes)}
                rating={game.rating}
                note={game.review}
              />
            )
          })}
        </PosterShelf>
      )}
    </Section>
  )
}
