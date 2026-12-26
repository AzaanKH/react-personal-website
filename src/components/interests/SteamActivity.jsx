import { useEffect, useState } from 'react'
import { steamHeader } from '../../lib/posters'
import { isGame, lastPlayedGame, readSeen, saveSeen } from '../../lib/steamActivity'

const LABEL_CLASSES = 'flex flex-wrap items-center gap-x-2 gap-y-1 [grid-area:1/1]'

function PlayedOn({ at }) {
  const date = new Date(at)
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year })
}

function Label({ children, date }) {
  return (
    <>
      <span className="uppercase tracking-[0.2em] text-(--color-accent)">{children}</span>
      {date && <span className="text-(--color-text-secondary)">{date}</span>}
    </>
  )
}

// What's being played on Steam, or what was last. Always there, at one height, so the shelves
// below stay put when it changes: the longest label is reserved, and the title keeps to a line.
export default function SteamActivity({ steamData, fetchedAt, errors, loading }) {
  const { profile, gameLibrary } = steamData
  // A failed Refresh keeps the old profile, which can't say what's on now.
  const live = profile?.gameextrainfo && !errors.profile && isGame({ appid: profile.gameid })
    ? { appid: Number(profile.gameid), name: profile.gameextrainfo, header: profile.gameart?.header, at: fetchedAt.profile }
    : null
  const [seen, setSeen] = useState(readSeen)
  if (live && live.at !== seen?.at) setSeen(live)
  useEffect(() => { if (seen) saveSeen(seen) }, [seen])

  const game = live ?? lastPlayedGame(gameLibrary, fetchedAt.games, seen)
  const pending = !game && loading
  const nothing = gameLibrary ? 'No recent games to show' : 'Not available right now'
  const header = game?.header ?? (game?.appid > 0 ? steamHeader(game.appid) : null)

  return (
    <div className={`hairline-card mb-2 flex items-center gap-5 p-4 sm:p-5 ${pending ? 'animate-pulse' : ''}`} data-activity>
      {header && (
        <img
          key={header}
          src={header}
          alt=""
          className="hidden h-16 w-auto rounded-md object-cover sm:block"
          onError={(event) => { event.currentTarget.hidden = true }}
        />
      )}
      {/* As tall as the picture, which not every game has. */}
      <div className="flex min-w-0 flex-1 flex-col justify-center sm:min-h-16" aria-live="polite" aria-atomic="true">
        <div className="mb-1.5 grid text-[0.7rem]">
          <p aria-hidden="true" className={`invisible ${LABEL_CLASSES}`}><Label date={<PlayedOn at={new Date(2000, 8, 28)} />}>Last played</Label></p>
          {!pending && (
            <p className={LABEL_CLASSES}>
              {live && (
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--color-accent) opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-(--color-accent)" />
                </span>
              )}
              <Label date={!live && game && <PlayedOn at={game.at} />}>{live ? 'Now playing' : 'Last played'}</Label>
            </p>
          )}
        </div>
        <p className={`display-heading truncate text-3xl ${game ? 'text-(--color-text)' : 'text-(--color-text-secondary)'}`}>
          {game?.name ?? (pending ? '\u00a0' : nothing)}
        </p>
      </div>
    </div>
  )
}
