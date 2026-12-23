import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Box, Gift, Images, Trophy, X } from 'lucide-react'
import BookProgress from './BookProgress'
import { SecretToast } from './SecretsHud'
import { syncThemeColor, useSystemTheme } from '../../hooks/useDarkMode'
import RouteLink from '../RouteLink'
import interests from '../../data/interests.json'
import modelCredits from '../../data/modelCredits.json'
import { findSecret } from '../../lib/roomSecrets'
import { gameObject, objectById, withCurrentRead, withGameDay } from '../../data/room'
import useCurrentRead from '../../lib/currentRead'
import useGameDay from '../../lib/gameDay'
import { PhotoStage, PosterStage } from './stages/MediaStages'
import { GameShelf } from './LiveBits'

// The 3D stage pulls in three.js, so it's its own chunk, loaded when a card needs it.
const ModelStage = lazy(() => import('./stages/ModelStage'))

// Trilogy films opened this visit (all three finds a secret).
const seenFilms = new Set()

// How long the card's entrance runs (`room-card-in` in room.css). Setting up WebGL and
// parsing a model blocks the main thread for a few hundred ms on a phone, which used to
// swallow most of the entrance, so the 3D stage mounts once it's over.
const CARD_IN_MS = 320

function Stage({ object, stage, pose, onUnavailable, settled }) {
  switch (stage.type) {
    case 'model':
    case 'headset':
    case 'plush':
    case 'pc': {
      const preview = stage.thumbnail
        ? <div className="room-stage room-stage--preview"><img src={stage.thumbnail} alt="" /></div>
        : <div className="room-stage room-stage--model"><p className="room-stage-note">Loading…</p></div>
      if (!settled) return preview
      return (
        <Suspense fallback={preview}>
          <ModelStage stage={stage} pose={pose} onUnavailable={onUnavailable}>{preview}</ModelStage>
        </Suspense>
      )
    }
    default:
      return <PosterStage stage={stage} title={object.title} oneUp={object.oneUp} />
  }
}

// A console's games (or the PC's), popping in. Each opens its own card.
function Games({ platforms, label = 'Games I’ve kept', title, onOpen }) {
  const games = interests.games.filter((game) => platforms.includes(game.platform)).map((game) => gameObject(game))
  if (!games.length) return null
  return (
    <div className="room-card-games">
      <p className="room-label">{label} · {games.length}</p>
      <GameShelf games={games} onOpen={onOpen} label={`${title} games`} />
    </div>
  )
}

function Credit({ stage }) {
  if (stage.type === 'model') {
    const credit = modelCredits.find((entry) => entry.file === stage.file)
    if (!credit) return null
    return (
      <p className="room-credit">
        3D model: <a href={credit.source} target="_blank" rel="noopener noreferrer">{credit.title}</a> by{' '}
        <a href={credit.authorUrl} target="_blank" rel="noopener noreferrer">{credit.author}</a>,{' '}
        <a href={credit.licenseUrl} target="_blank" rel="noopener noreferrer">{credit.license}</a>. {credit.changes}.
      </p>
    )
  }
  if (stage.credit === 'tmdb') return <p className="room-credit">Poster from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
  if (stage.credit === 'igdb') return <p className="room-credit">Cover from IGDB.</p>
  if (stage.credit === 'book') return <p className="room-credit">Cover from the publisher.</p>
  if (stage.credit === 'steam-art') return <p className="room-credit">Art from Steam.</p>
  if (stage.credit === 'steam') return <p className="room-credit">Art and hours from Steam.</p>
  if (stage.type === 'pc') return <p className="room-credit">Drawn in code from the parts list, not to scale.</p>
  return null
}

// One object's card, as a modal dialog. `object` is a room.js entry (or a card built by
// mediaObject/gameObject for a poster); null closes it.
// A tap or click focuses the dialog itself to avoid a ring on Close in Safari.
// Opening with the keyboard still lands on Close.
let pointerType = null
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', event => { pointerType = event.pointerType }, true)
  document.addEventListener('keydown', () => { pointerType = null }, true)
}

export default function InspectCard({ object, onClose, onNavigate, onOpen }) {
  const dialogRef = useRef(null)
  const [view, setView] = useState(() =>
    typeof window !== 'undefined' && window.WebGL2RenderingContext ? 'model' : 'unavailable')
  const showFallback = useCallback(() => setView('unavailable'), [])
  const [photo, setPhoto] = useState(0)
  const [settled, setSettled] = useState(false)
  const read = useCurrentRead()
  const game = useGameDay()
  const systemTheme = useSystemTheme()

  // Each card is its own mount (RoomPage keys it by object), so this runs once per card.
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => setSettled(true), reduced ? 0 : CARD_IN_MS)
    return () => {
      // Undo the dim below; passive cleanups run once the dialog has left the DOM.
      clearTimeout(timer)
      syncThemeColor()
    }
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !object) return
    if (!dialog.open) {
      // Older browsers (and jsdom) have no showModal: open it in place instead.
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    }
    // Dim Safari's bars with the page under the backdrop.
    syncThemeColor()
    if (object.returnGame) {
      const games = dialog.querySelectorAll('[data-game]')
      const trigger = [...games].find(button => button.dataset.game === object.returnGame)
      trigger?.focus()
    } else if (pointerType) {
      dialog.focus()
    }
    // Consoles carry a `platform`; game cards (also on the screen wall) don't.
    if (object.platform) findSecret('console')
    if (object.trilogy) {
      seenFilms.add(object.id)
      if (seenFilms.size >= 3) findSecret('trilogy')
    }
  }, [object])

  if (!object) return null
  // The book being read gets its kicker and progress here, so they follow Hardcover; the
  // cap gets its game-day kicker the same way.
  const { kicker, facts, progress } = withGameDay(withCurrentRead(object, read), game)
  const in3d = view === 'model'
  const stage = in3d && object.stage.model ? object.stage.model : object.stage

  const isGallery = object.stage.type === 'photos' || object.stage.type === 'plush'
  const library = objectById(object.libraryId)
  const hasGames = Boolean(object.platform || object.games)
  const openGame = game => onOpen({ ...game, libraryId: object.id })
  const ShelfIcon = object.team ? Trophy : Gift

  function browsePhotos(event) {
    if (stage.type !== 'photos' || event.altKey || event.metaKey || event.ctrlKey) return
    const count = stage.views.length
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const step = event.key === 'ArrowRight' ? 1 : -1
      setPhoto(current => (current + step + count) % count)
    }
  }

  const close = () => {
    const dialog = dialogRef.current
    if (typeof dialog?.close === 'function') dialog.close()
    else dialog?.removeAttribute('open')
    onClose()
    // WebKit may paint a keyboard ring on touch dismissal. Keep focus at the
    // trigger for assistive technology and show the ring again on keyboard input.
    const trigger = document.activeElement
    if (pointerType === 'touch' && trigger?.matches('button:focus-visible')) {
      trigger.focus({ preventScroll: true, focusVisible: false })
      if (trigger.matches(':focus-visible')) {
        trigger.dataset.touchReturn = ''
        const clear = () => {
          delete trigger.dataset.touchReturn
          trigger.removeEventListener('blur', clear)
          trigger.removeEventListener('keydown', clear)
        }
        trigger.addEventListener('blur', clear)
        trigger.addEventListener('keydown', clear)
      }
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="room-dialog"
      tabIndex={-1}
      data-gallery={isGallery ? object.id : undefined}
      data-library={hasGames || library ? '' : undefined}
      onKeyDown={browsePhotos}
      aria-labelledby="room-card-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        // A click on the backdrop (the dialog element itself, outside the card) closes it.
        if (event.target === event.currentTarget) close()
      }}
    >
      {/* Phones: Safari colours its status bar from a fixed, opaque element at the top, and
          while a modal is open it only looks inside the dialog. This dims it with the page.
          The card's entrance runs on the inner box, so the dialog has no transform and the
          bar stays pinned to the viewport. */}
      <div className="room-dialog-bar" aria-hidden="true" />
      {/* The same for the bottom toolbar. Safari reads that edge once per element, not when its
          colour changes, so a new system theme makes a new element. */}
      <div key={systemTheme} className="room-dialog-bar room-dialog-bar--bottom" aria-hidden="true" />
      <div className="room-dialog-inner">
        <div className="room-card-actions">
          {hasGames && <p className="room-label room-label--accent">{kicker}</p>}
          {library && (
            <button type="button" className="room-game-back"
              onClick={() => onOpen({ ...library, returnGame: object.id })}>
              <ArrowLeft size={16} aria-hidden="true" /> {library.platform ? library.title : 'PC'} games
            </button>
          )}
          <button type="button" className="room-chip room-card-close" aria-label="Close" onClick={close} autoFocus>
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        <div className="room-card">
          <div className="room-card-stage">
            {stage.type === 'photos' ? (
              <PhotoStage stage={stage} index={photo} select={setPhoto} />
            ) : stage.thumbnail && view === 'unavailable' ? (
              <div className="room-stage room-stage--still"><img src={stage.thumbnail} alt={stage.label} /></div>
            ) : (
              <Stage object={object} stage={stage} pose={object.stage.views?.[photo]?.pose ?? stage.pose}
                onUnavailable={isGallery || stage.thumbnail ? showFallback : undefined} settled={settled} />
            )}
          </div>
          <div className="room-card-body">
            {!hasGames && (
              <div className="room-card-head">
                <p className="room-label room-label--accent">
                  {isGallery && <ShelfIcon size={17} aria-hidden="true" />}
                  {kicker}
                </p>
              </div>
            )}
            <h2 id="room-card-title" className="room-card-title">{object.title}</h2>
            <BookProgress value={progress} />
            {object.line && <blockquote className="room-card-line">{object.line}</blockquote>}
            {facts?.length > 0 && (
              <dl className="room-card-facts">
                {facts.map(({ k, v }) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {object.platform && <Games platforms={[object.platform]} title={object.title} onOpen={openGame} />}
            {object.games && <Games platforms={object.games.platforms} label={object.games.label} title={object.title} onOpen={openGame} />}
            {object.link && (
              <RouteLink
                to={object.link.page}
                slug={object.link.slug}
                onNavigate={onNavigate}
                className="room-cta"
                onClick={(event) => {
                  // A plain click navigates away, so close the card first; a modifier click
                  // opens a new tab and leaves this card open.
                  if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) dialogRef.current?.close?.()
                }}
              >
                {object.link.label}
                <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
              </RouteLink>
            )}
            {object.href && (
              <a href={object.href.url} className="room-chip room-chip--wide room-card-out" target="_blank" rel="noopener noreferrer">
                {object.href.label}
                <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
            {object.stage.model && view !== 'unavailable' && (
              <button type="button" className="room-chip room-chip--wide room-stage-switch" onClick={() => setView(in3d ? 'photos' : 'model')}>
                {in3d ? <Images size={18} aria-hidden="true" /> : <Box size={18} aria-hidden="true" />}
                {in3d ? 'View photos' : 'View in 3D'}
              </button>
            )}
            <Credit stage={stage} />
          </div>
        </div>
        <SecretToast />
      </div>
    </dialog>
  )
}
