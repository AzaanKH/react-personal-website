import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { AnimatePresence, m, useInView, useReducedMotion } from 'motion/react'
import { ChevronDown, Trophy } from 'lucide-react'
import { useSleeper } from '../../hooks/useSleeper'
import { canDrive } from '../../lib/fantasySeason'
import { openNflPlayers, prefetchNflPlayers } from '../../lib/nflPlayers'
import { matchupResult, playerGameState } from '../../lib/sleeper'
import Section, { UpdatedAt } from './Section'
import SeasonWeeks, { SeasonWeeksPlaceholder } from './SeasonWeeks'
import VictoryBurst from './VictoryBurst'
import { EASE_OUT } from '../../lib/motion'

// Celebration state per "season-week" for this page load: undefined → 'playing' → 'done'.
// Kept outside the card (like HomePage's hasPlayedIntro) so returning to the page, the
// 3-minute poll, or the result briefly disappearing (schedule fetch failing, then
// recovering) never replays a week. Read through useSyncExternalStore so every render
// sees the current state, not a value captured at mount.
const celebrations = new Map()
const celebrationListeners = new Set()
const subscribeToCelebrations = (listener) => {
  celebrationListeners.add(listener)
  return () => celebrationListeners.delete(listener)
}
const setCelebration = (key, status) => {
  celebrations.set(key, status)
  celebrationListeners.forEach((listener) => listener())
}

const ordinal = (n) => {
  const suffix = ['th', 'st', 'nd', 'rd'][(n % 100 >= 11 && n % 100 <= 13) || n % 10 > 3 ? 0 : n % 10]
  return `${n}${suffix}`
}

const formatPoints = (points) => (points == null ? '—' : points.toFixed(2))

function ScoreRow({ label, points, highlighted, leading, celebrate, onCelebrated }) {
  return (
    <div
      className="fantasy-score flex items-baseline justify-between gap-4 rounded-lg px-4 py-3"
      style={{
        backgroundColor: highlighted ? 'color-mix(in srgb, var(--color-accent) 10%, transparent)' : 'transparent',
        border: `1px solid ${highlighted ? 'color-mix(in srgb, var(--color-accent) 35%, transparent)' : 'var(--color-border)'}`,
      }}
    >
      <span
        className="min-w-0 truncate text-sm font-medium"
        style={{ color: highlighted ? 'var(--color-accent)' : 'var(--color-text-secondary)' }}
      >
        {label}
      </span>
      <m.span
        className="relative inline-block shrink-0 origin-right font-semibold tabular-nums"
        style={{ fontSize: '1.5rem', color: leading ? 'var(--color-text)' : 'var(--color-text-secondary)' }}
        animate={celebrate ? { scale: [1, 1.18, 1] } : undefined}
        transition={{ duration: 0.6, ease: EASE_OUT }}
      >
        {formatPoints(points)}
        {/* Its own presence boundary; see VictoryBurst. */}
        <AnimatePresence>{celebrate && <VictoryBurst key="burst" onDone={onCelebrated} />}</AnimatePresence>
      </m.span>
    </div>
  )
}

function PointsCell({ points, state }) {
  if (state === 'upcoming' || state === 'bye') {
    return (
      <span className="text-[0.7rem] uppercase tracking-widest" style={{ color: 'var(--color-text-secondary)' }}>
        {state === 'bye' ? 'Bye' : 'Yet to play'}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium tabular-nums" style={{ color: 'var(--color-text)' }}>
      {state === 'live' && (
        <span className="relative flex h-1.5 w-1.5" title="Game in progress">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ backgroundColor: 'var(--color-accent)' }} />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--color-accent)' }} />
          <span className="sr-only">Playing now:</span>
        </span>
      )}
      {formatPoints(points)}
    </span>
  )
}

// Sleeper's image CDN (undocumented, ~22 KB headshots, cached 31 days). Team defenses use
// the team logo; their player ID is the team abbreviation. Falls back to initials.
const playerImage = (playerId, position) =>
  position === 'DEF'
    ? `https://sleepercdn.com/images/team_logos/nfl/${playerId.toLowerCase()}.png`
    : `https://sleepercdn.com/content/nfl/players/thumb/${playerId}.jpg`

function PlayerAvatar({ playerId, name, position }) {
  const [failed, setFailed] = useState(false)
  const initials = name?.split(' ').map((part) => part[0]).slice(0, 2).join('') ?? ''

  return (
    <span
      className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-[0.6rem] font-medium"
      style={{ backgroundColor: 'var(--color-border-subtle)', color: 'var(--color-text-secondary)' }}
      aria-hidden="true"
    >
      {playerId && !failed ? (
        <img
          src={playerImage(playerId, position)}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className={`h-full w-full ${position === 'DEF' ? 'object-contain p-1' : 'object-cover object-top'}`}
        />
      ) : (
        initials
      )}
    </span>
  )
}

function LineupColumn({ title, lineup, players, gameStatus, highlighted }) {
  return (
    <div className="min-w-0">
      <h4
        className="eyebrow mb-3"
        style={{ color: highlighted ? 'var(--color-accent)' : 'var(--color-text-secondary)' }}
      >
        {title}
      </h4>
      <ol className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
        {lineup.map(({ slot, playerId, points }, index) => {
          const [name, position, team] = (playerId && players?.[playerId]) || []
          return (
            <li
              key={`${slot}-${index}`}
              className="fantasy-player grid grid-cols-[3rem_auto_1fr_minmax(5.25rem,auto)] items-center gap-3 py-2"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <span
                className="rounded-sm px-1.5 py-0.5 text-center text-[0.6rem] font-medium uppercase tracking-[0.08em]"
                style={{ color: 'var(--color-text-secondary)', backgroundColor: 'var(--color-border-subtle)' }}
              >
                {slot === 'SUPER_FLEX' ? 'SFLX' : slot}
              </span>
              {/* Waits for the name list, so an unknown ID never flashes a broken image. */}
              <PlayerAvatar playerId={players ? playerId : null} name={name} position={position} />
              <span className="min-w-0">
                <span className="block truncate text-sm" style={{ color: 'var(--color-text)' }}>
                  {!playerId ? 'Empty' : name ?? (players ? 'Unknown player' : '…')}
                </span>
                {/* The second line is held (blank) while names load, so rows don't grow when they arrive. */}
                {(position || (playerId && !players)) && (
                  <span className="block text-[0.7rem]" style={{ color: 'var(--color-text-secondary)' }}>
                    {position ? `${position}${team ? ` · ${team}` : ''}` : '\u00a0'}
                  </span>
                )}
              </span>
              {/* The points column is always wide enough for "Yet to play": that label needs the
                  team, which arrives with the names, and used to widen the column when it did. */}
              <span className="block text-right">
                <PointsCell points={points} state={playerId ? playerGameState(gameStatus, team) : null} />
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Lineups({ matchup, teamName }) {
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [players, setPlayers] = useState(null)
  const [playersError, setPlayersError] = useState(null)

  const toggle = () => {
    const next = !open
    setOpen(next)
    // Usually fetched already (see FantasySection), or on their way.
    if (next && !players) {
      setPlayersError(null)
      openNflPlayers()
        .then(setPlayers)
        .catch(() => setPlayersError('Player names are unavailable right now.'))
    }
  }

  return (
    <div className="col-span-full">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="hover-text inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[0.7rem] uppercase tracking-[0.12em]"
        style={{ color: 'var(--color-text-secondary)', border: '1px solid var(--color-border)' }}
      >
        {/* Both labels share one grid cell, so the button keeps the wider one's width. */}
        <span className="inline-grid">
          <span className="[grid-area:1/1]">{open ? 'Hide lineups' : 'Show lineups'}</span>
          <span className="invisible [grid-area:1/1]" aria-hidden="true">{open ? 'Show lineups' : 'Hide lineups'}</span>
        </span>
        <ChevronDown
          size={13}
          strokeWidth={1.6}
          aria-hidden="true"
          style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.25s var(--ease-out)' }}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <m.div
            id={panelId}
            key="lineups"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            className="overflow-hidden"
          >
            <div className="pt-6">
              {playersError && (
                <p className="mb-4 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
                  {playersError}
                </p>
              )}
              <div className="fantasy-lineups grid gap-8 sm:grid-cols-2">
                <LineupColumn title={teamName} lineup={matchup.myLineup} players={players} gameStatus={matchup.gameStatus} highlighted />
                <LineupColumn title="Opponent" lineup={matchup.opponentLineup} players={players} gameStatus={matchup.gameStatus} />
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// What stands in for a matchup between games: where the season is.
function PlayoffNote({ playoffs }) {
  const { state, round, toGo, week, bye } = playoffs
  const [title, note] = {
    alive: [`${round} next`, [bye && 'First-round bye', week && `Week ${week}`, `${toGo} ${toGo === 1 ? 'win' : 'wins'} from the title`].filter(Boolean).join(' · ')],
    champion: ['League champion', 'Won the final'],
    'runner-up': ['Runner-up', 'Lost the final'],
    out: ['Out of the playoffs', `Lost in the ${round?.toLowerCase()}`],
    missed: ['Season over', 'Missed the playoffs'],
  }[state]
  return (
    <>
      <p className="flex items-center gap-2 text-xl font-semibold" style={{ color: 'var(--color-text)' }}>
        {state === 'champion' && <Trophy size={20} strokeWidth={1.8} aria-hidden="true" style={{ color: 'var(--color-accent)' }} />}
        {title}
      </p>
      <p className="mt-1 text-sm" style={{ color: 'var(--color-text-secondary)' }}>{note}</p>
    </>
  )
}

const RESULT_LABELS = { won: 'Won', lost: 'Lost', tied: 'Tied' }

// The week's result once every game is final. A win gets a stamped badge; the confetti
// is FantasyCard's, since it bursts from the score.
function ResultBadge({ result, stamp }) {
  const won = result === 'won'
  return (
    <m.span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.65rem] font-medium uppercase tracking-[0.14em]"
      style={{
        color: won ? 'var(--color-accent)' : 'var(--color-text-secondary)',
        border: `1px solid ${won ? 'color-mix(in srgb, var(--color-accent) 45%, transparent)' : 'var(--color-border)'}`,
        backgroundColor: won ? 'color-mix(in srgb, var(--color-accent) 10%, transparent)' : 'transparent',
      }}
      initial={stamp ? { scale: 1.8, rotate: -12, opacity: 0 } : false}
      animate={{ scale: 1, rotate: won ? -3 : 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.15 }}
    >
      {won && <Trophy size={12} strokeWidth={1.8} aria-hidden="true" />}
      {RESULT_LABELS[result]}
    </m.span>
  )
}

function FantasyCard({ summary }) {
  const { record, matchup, playoffs } = summary
  // A playoff week is called by its round.
  const round = playoffs?.week === matchup?.week ? playoffs?.round : null
  const recordText = `${record.wins}–${record.losses}${record.ties ? `–${record.ties}` : ''}`
  const iAmLeading = matchup && matchup.myPoints >= (matchup.opponentPoints ?? 0)
  const result = matchupResult(matchup)

  // Celebrate a won week once, when the card is first mostly on screen. Once started,
  // the burst finishes even if the result drops out mid-way. A visitor who leaves the
  // page mid-burst sees it again on return: it's only 'done' once it has played out.
  const cardRef = useRef(null)
  const inView = useInView(cardRef, { once: true, amount: 0.4 })
  const prefersReducedMotion = useReducedMotion()
  const weekKey = matchup ? `${summary.season}-${matchup.week}` : null
  const celebration = useSyncExternalStore(subscribeToCelebrations, () => celebrations.get(weekKey), () => undefined)
  const canCelebrate = result === 'won' && inView && !prefersReducedMotion
  // Also true in the render before the effect below records 'playing', so the badge
  // mounts with its stamp.
  const celebrate = celebration === 'playing' || (canCelebrate && celebration === undefined)

  useEffect(() => {
    if (canCelebrate && celebrations.get(weekKey) === undefined) setCelebration(weekKey, 'playing')
  }, [canCelebrate, weekKey])

  const finishCelebration = useCallback(() => setCelebration(weekKey, 'done'), [weekKey])

  return (
    // overflow-clip keeps the confetti from widening <main>'s scroll area. min-h-71 is the
    // loading card's height, and enough for the playoffs' note, which can come late.
    <div ref={cardRef} className="hairline-card relative grid min-h-71 grid-cols-1 gap-8 overflow-clip p-6 sm:p-8 md:grid-cols-[1fr_1.1fr]">
      <div>
        <p className="text-sm font-medium" style={{ color: 'var(--color-accent)' }}>
          {summary.teamName}
        </p>
        <p
          className="display-heading mt-3"
          style={{ fontSize: 'var(--text-feature)', color: 'var(--color-text)' }}
        >
          <span className="sr-only">Record: </span>
          {recordText}
        </p>
        <p className="mt-3 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
          {ordinal(summary.rank)} of {summary.totalTeams} · {summary.pointsFor.toLocaleString()} points for
        </p>
        {summary.medianGames && (
          <p className="mt-1 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
            Record includes a game against the league median each week.
          </p>
        )}
      </div>

      <div className="flex flex-col justify-center">
        {matchup ? (
          <>
            <div className="mb-3 flex min-h-6 items-center justify-between gap-3">
              <p className="eyebrow" style={{ color: 'var(--color-text-secondary)' }}>
                {round && `${round} · `}Week {matchup.week} {result ? '· Final' : 'matchup'}
              </p>
              {/* Waits for the card to be on screen, so a win's stamp lands with the confetti. */}
              <AnimatePresence>
                {result && (result !== 'won' || inView) && (
                  <ResultBadge key={result} result={result} stamp={celebrate} />
                )}
              </AnimatePresence>
            </div>
            <div className="space-y-2">
              <ScoreRow label={summary.teamName} points={matchup.myPoints} highlighted leading={iAmLeading} celebrate={celebrate} onCelebrated={finishCelebration} />
              <ScoreRow label="Opponent" points={matchup.opponentPoints} leading={!iAmLeading} />
            </div>
          </>
        ) : playoffs ? <PlayoffNote playoffs={playoffs} /> : summary.weeks && (
          <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
            No matchup this week.
          </p>
        )}
      </div>

      {matchup?.myLineup?.length > 0 && <Lineups matchup={matchup} teamName={summary.teamName} />}
    </div>
  )
}

// `onSeason` hears the season for the Room's TV: undefined until it's known, null if there is
// none to show. `onReplay` plays it there again.
export default function FantasySection({ onSeason, onReplay }) {
  const { summary, loading, settled, error, lastUpdated } = useSleeper()
  // Not while a saved one is being checked: the TV would play it, then change.
  const season = settled ? canDrive(summary) ? summary : null : undefined
  useEffect(() => {
    onSeason?.(season)
  }, [season, onSeason])
  useEffect(() => () => onSeason?.(undefined), [onSeason])
  // The lineups' names, once Sleeper's answers are in, so they never compete with the score.
  const hasLineups = settled && summary?.matchup?.myLineup?.length > 0
  useEffect(() => (hasLineups ? prefetchNflPlayers() : undefined), [hasLineups])

  return (
    <Section
      id="football"
      title="Fantasy football"
      aside={
        <p role="status" aria-live="polite" className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
          <UpdatedAt timestamp={lastUpdated} />
          {error && summary && ' · Showing the last saved scores.'}
        </p>
      }
    >
      {loading ? (
        <>
          <div
            className="hairline-card h-71 animate-pulse"
            aria-busy="true"
            aria-label="Loading fantasy football"
          />
          <SeasonWeeksPlaceholder onReplay={onReplay} />
        </>
      ) : summary ? (
        <>
          <FantasyCard summary={summary} />
          {summary.weeks
            ? summary.weeks.length > 0 && <SeasonWeeks summary={summary} onReplay={onReplay} />
            : <SeasonWeeksPlaceholder onReplay={onReplay} />}
        </>
      ) : (
        <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
          {error ? 'Sleeper is unavailable right now.' : 'No Sleeper league this season yet.'}
        </p>
      )}
    </Section>
  )
}
