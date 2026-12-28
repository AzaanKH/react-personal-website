import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight } from 'lucide-react'
import { WALLS, SHELF_GROUPS, MEDIA_SECTIONS, GEAR, objectsOnWall, objectById, withGameDay } from '../data/room'
import interests from '../data/interests.json'
import BookProgress from '../components/room/BookProgress'
import useCurrentRead from '../lib/currentRead'
import useGameDay from '../lib/gameDay'
import { Football, MediaCredit, ProjectLinks, WindowStrip } from '../components/room/RoomFlat'
import Notebook from '../components/room/Notebook'
import RoomProject from '../components/room/RoomProject'
import RoomDirectory from '../components/room/RoomDirectory'
import GamingSection from '../components/interests/GamingSection'
import MediaSection from '../components/interests/MediaSection'
import ErrorBoundary from '../components/ErrorBoundary'
import AreaIcon from './AreaIcon'
import { collections } from './collections'

function ObjectButton({ item, highlight, setHighlight, onOpen, children, className }) {
  return (
    <button type="button" className={className} data-inspect={item.id} data-object={item.id} aria-label={item.book ? undefined : item.title}
      data-highlight={highlight === item.id ? '' : undefined}
      onPointerEnter={e => { if (e.pointerType === 'mouse') setHighlight?.(item.id) }}
      onPointerLeave={() => setHighlight?.(null)}
      onFocus={() => setHighlight?.(item.id)} onBlur={() => setHighlight?.(null)}
      aria-haspopup="dialog" onClick={() => onOpen(item.id)}>
      {children}
    </button>
  )
}

function GameCount({ platform }) {
  const count = interests.games.filter(game => game.platform === platform).length
  return <small>{count} {count === 1 ? 'game' : 'games'}</small>
}

function Items({ items, label, ...actions }) {
  return (
    <div className="clay-items" role="group" aria-label={label} data-browse={label}>
      {items.map(item => (
        <ObjectButton key={item.id} item={item} {...actions}>
          {item.title}
          {item.platform && <GameCount platform={item.platform} />}
          <ChevronRight size={16} aria-hidden="true" />
        </ObjectButton>
      ))}
    </div>
  )
}

function CurrentBook({ read, book, ...actions }) {
  const details = (
    <span>
      <span className="shelf-kicker">Currently reading</span>
      <strong>{read.title}</strong>
      {book
        ? <span className="shelf-note">{book.line?.split(/(?<=\.) /)[0] ?? read.by}</span>
        : read.by && <span className="shelf-author">{read.by}</span>}
      <BookProgress value={read.progress} />
      {book ? (
        <span className="shelf-more">Open book <ChevronRight size={14} aria-hidden="true" /></span>
      ) : read.url && (
        <span className="shelf-more">View on Hardcover <ArrowUpRight size={14} aria-hidden="true" />
          <span className="sr-only"> (opens in a new tab)</span>
        </span>
      )}
    </span>
  )

  if (!book) {
    return read.url
      ? <a className="shelf-feature" href={read.url} target="_blank" rel="noopener noreferrer">{details}</a>
      : <div className="shelf-feature">{details}</div>
  }
  return (
    <ObjectButton item={book} {...actions} className="shelf-feature">
      <img src={book.stage.src} alt="" />
      {details}
    </ObjectButton>
  )
}

function Covers({ items, group, game, ...actions }) {
  return (
    <div className="shelf-covers" data-group={group}>
      {items.map(item => {
        const { stage, kicker } = withGameDay(item, game)
        const image = stage.thumbnail ?? (stage.views ? stage.views[0].base + '-640.webp' : stage.src)
        return (
          <ObjectButton key={item.id} item={item} {...actions}>
            <span className="shelf-art">
              <img src={image} alt="" onError={event => {
                const img = event.currentTarget
                if (stage.fallbackSrc && img.src !== stage.fallbackSrc) img.src = stage.fallbackSrc
                else img.hidden = true
              }} />
            </span>
            <span>{item.title}</span>
            {kicker !== item.kicker && <span className="shelf-kicker">{kicker}</span>}
          </ObjectButton>
        )
      })}
    </div>
  )
}

function Shelf({ group, ...actions }) {
  const read = useCurrentRead()
  const game = useGameDay()
  const active = SHELF_GROUPS.find(entry => entry.id === group)
  const items = objectsOnWall('shelf').filter(active.matches)
  const book = objectById(read?.id)
  return (
    <div role="group" aria-label={active.label} data-browse={group} className="shelf-gallery">
      {group === 'books' && read && <CurrentBook read={read} book={book} {...actions} />}
      {group === 'favorites' ? (
        <>
          <div className="shelf-favorites">
            <h3>The Dark Knight trilogy</h3>
            <a href="#all-movies">All {interests.movies.length} movies <ArrowRight size={15} aria-hidden="true" /></a>
          </div>
          <Covers group="movies" items={items.filter(item => item.source.startsWith('movies:'))} game={game} {...actions} />
          <div className="shelf-favorites">
            <h3>Games I love</h3>
            <div>
              <a href="#view-screen">Consoles <ArrowRight size={15} aria-hidden="true" /></a>
              <a href="#gaming">PC games <ArrowRight size={15} aria-hidden="true" /></a>
            </div>
          </div>
          <Covers group="games" items={items.filter(item => item.source.startsWith('games:'))} game={game} {...actions} />
        </>
      ) : (
        <Covers group={group} items={items.filter(item => item !== book)} game={game} {...actions} />
      )}
    </div>
  )
}

export function Collection({ wall, group, expandMovies, phone = false, onNavigate, onOpenProject, lit, setLit, football, ...actions }) {
  const { onOpen } = actions
  if (wall === 'shelf') return <Shelf group={group} {...actions} />
  if (wall === 'window') return <WindowStrip phone={phone} onNavigate={onNavigate} />
  if (wall === 'notebook') return <Notebook group={group} onNavigate={onNavigate} />
  if (wall === 'desk') return <ProjectLinks onOpenProject={onOpenProject} lit={lit} setLit={setLit} onNavigate={onNavigate} />
  if (group === 'gaming') {
    return (
      <>
        <Items items={GEAR} label="Equipment" {...actions} />
        <GamingSection compact pcOnly onOpen={onOpen} />
      </>
    )
  }
  if (group === 'football') return <Football onNavigate={onNavigate} onOpenProject={onOpenProject} {...football} />
  if (group === 'consoles') return <Items items={objectsOnWall(wall)} label="Consoles" {...actions} />
  const media = MEDIA_SECTIONS.find(item => item.id === group)
  return (
    <>
      <MediaSection key={expandMovies ? 'all-movies' : group} compact defaultExpanded={expandMovies}
        id={group} title={media.label} entries={interests[group]} onOpen={onOpen} />
      <MediaCredit />
    </>
  )
}

export default function ClayCollection({ inside, view, group, browse, select, setPointing, openProject, onCloseProject, ...actions }) {
  const wall = WALLS.find(w => w.id === view)
  if (!inside && !wall) {
    const { lit, setLit, onOpenProject, onNavigate } = actions
    return (
      <div className="clay-collection">
        <RoomDirectory select={select} setPointing={setPointing} lit={lit} setLit={setLit} onOpenProject={onOpenProject} onNavigate={onNavigate} />
      </div>
    )
  }
  return (
    <div className="clay-collection">
      <nav data-tour="walls" aria-label="Walls" className="clay-tabs">
        <button type="button" className="clay-back" onClick={() => select('home')}>
          <ArrowLeft size={17} aria-hidden="true" /> Room overview
        </button>
        {WALLS.map(({ id, name, short, title }) => (
          <button type="button" key={id} data-view={id} onClick={() => select(id)} aria-pressed={view === id} aria-label={title}>
            <AreaIcon id={id} size={17} />{short ?? name}
          </button>
        ))}
      </nav>
      {openProject ? (
        <section id={view} aria-label={openProject.name} className="clay-selection">
          <RoomProject project={openProject} onOpen={actions.onOpenProject} onClose={onCloseProject} onNavigate={actions.onNavigate} />
        </section>
      ) : wall && (
        <section id={view} aria-label={wall.title} className="clay-selection">
          <h2 data-page-focus tabIndex={-1}>{wall.title}</h2>
          {collections[view].length > 1 && (
            <div className="shelf-filters" role="group" aria-label={view === 'shelf' ? 'Browse the shelf' : 'Browse ' + wall.title}>
              {collections[view].map(({ id, label }) => (
                <button type="button" key={id} aria-pressed={id === group} onClick={() => browse(id)}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <ErrorBoundary compact key={view + group}>
            <Collection wall={view} group={group} {...actions} />
          </ErrorBoundary>
        </section>
      )}
    </div>
  )
}
