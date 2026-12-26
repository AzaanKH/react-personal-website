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
const RECENT_NOTE = 'Last two weeks'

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

// Holds a shelf's space until its games land, or for good if they can't be loaded, so
// nothing below it moves. The section's status line says it's loading.
function EmptyShelf({ failed, compact, title, description, note }) {
  return (
    <PosterShelf compact={compact} title={title} description={note ?? (failed ? 'Could not be loaded' : description)} level={4}>
      {Array.from({ length: compact ? 3 : SHELF_SIZE }, (_, i) => (
        <li key={i} aria-hidden="true">
          <div className={failed ? '' : 'animate-pulse'} style={{ aspectRatio: '2 / 3', borderRadius: 10, backgroundColor: 'var(--color-border-subtle)' }} />
          <p className="poster-title mt-2.5 text-sm">&nbsp;</p>
        </li>
      ))}
    </PosterShelf>
  )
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

// Takes exactly the room of the words it replaces, so even a long name can't wrap the heading.
function LiveNote({ game }) {
  return (
    <span className="grid text-right" style={{ color: 'var(--color-accent)' }}>
      <span className="invisible [grid-area:1/1]" aria-hidden="true">{RECENT_NOTE}</span>
      <span className="w-0 min-w-full self-center [grid-area:1/1]" title={game}>
        <span className="block truncate">Now playing</span>{' '}
        <span className="block truncate">{game}</span>
      </span>
    </span>
  )
}

export default function GamingSection({ onOpen, compact, pcOnly = false }) {
  const favorites = pcOnly ? interests.games.filter(game => ['pc', 'steam'].includes(game.platform)) : interests.games
  const { steamData, errors, error, refreshing, partialFailure, lastUpdated, refetch } = useSteamData(ENDPOINTS)
  const player = steamData.profile
  const recentGames = (steamData.recentGames ?? []).slice(0, SHELF_SIZE)
  const library = steamData.gameLibrary ?? []
  // Steam counts non-game apps (e.g. Wallpaper Engine) as played; interests.json lists
  // the ones to leave out. Titles there are only for whoever edits the file.
  const hidden = new Set((interests.hideFromMostPlayed ?? []).map((app) => app.appid))
  const mostPlayed = [...library]
    .filter((game) => game.playtime_forever > 0 && !hidden.has(game.appid))
    .sort((a, b) => b.playtime_forever - a.playtime_forever)
    .slice(0, SHELF_SIZE)
  // The profile lands after the saved shelves are on screen, where a banner above them would
  // move the cards under the pointer. Then the first shelf's heading says it instead.
  const [bannerOnTop] = useState(!!player?.gameextrainfo)
  const showBanner = player?.gameextrainfo && (bannerOnTop || steamData.recentGames?.length === 0)
  const liveNote = player?.gameextrainfo && !showBanner
    ? <LiveNote game={player.gameextrainfo} />
    : null
  // One game alone has a shorter layout. A shelf first drawn as a row of posters stays one.
  const [recentIsRow] = useState(steamData.recentGames?.length !== 1)
  const waiting = (!steamData.recentGames && !errors.recent) || (!steamData.gameLibrary && !errors.games)
  const libraryMinutes = new Map(library.map((game) => [game.appid, game.playtime_forever]))

  return (
    <Section
      id="gaming"
      title="Video games"
      aside={
        // The text wraps beside the button, inside its height, so a longer message moves nothing.
        <div className="flex min-w-52 flex-1 items-center justify-end gap-3 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
          <p role="status" aria-live="polite" className="text-right leading-[1.2]">
            {refreshing ? 'Refreshing Steam data…'
              : error ?? (waiting || !lastUpdated ? 'Loading Steam data…' : <UpdatedAt timestamp={lastUpdated} />)}
            {partialFailure && !refreshing && ' · Some data didn’t load.'}
          </p>
          <button
            type="button"
            onClick={refetch}
            disabled={refreshing}
            className="hover-text inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 uppercase tracking-[0.12em] disabled:cursor-default disabled:opacity-60"
            style={{ border: '1px solid var(--color-border)' }}
          >
            <RefreshCw size={12} strokeWidth={1.6} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            Refresh
          </button>
        </div>
      }
    >
      {showBanner && <NowPlaying player={player} />}

      {!steamData.recentGames && (
        <EmptyShelf failed={!!errors.recent} compact={compact} title="Recently played" description={RECENT_NOTE} note={liveNote} />
      )}
      {recentGames.length > 0 && (
        <PosterShelf compact={compact} title="Recently played" description={liveNote ?? RECENT_NOTE} level={4}>
          {recentGames.map((game) => (
            <SteamPoster key={game.appid} game={game} meta={formatHours(game.playtime_2weeks)} onOpen={onOpen} />
          )).concat(recentIsRow && recentGames.length === 1 ? <li key="space" aria-hidden="true" /> : [])}
        </PosterShelf>
      )}
      {!steamData.gameLibrary && (
        <EmptyShelf failed={!!errors.games} compact={compact} title="Most played" description="All time on Steam" />
      )}
      {mostPlayed.length > 0 && (
        <PosterShelf compact={compact} title="Most played" description="All time on Steam" level={4}>
          {mostPlayed.map((game) => (
            <SteamPoster key={game.appid} game={game} meta={formatHours(game.playtime_forever)} onOpen={onOpen} />
          ))}
        </PosterShelf>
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
