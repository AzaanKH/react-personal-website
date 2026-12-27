import { use, useState } from 'react'
import { Star } from 'lucide-react'
import PosterCarousel from './PosterCarousel'
import { CarouselCopyContext } from './carouselCopy'
import { tileSources } from '../../lib/posters'

// The tiles are 85 to 170px wide. Claiming 100px gives a 3x phone the 300px file, which
// is all most Steam games have.
const TILE_SIZES = '100px'

// One card for every shelf: movies, shows, anime, and games. Posters sit in a 2:3
// frame; IGDB's ~3:4 covers are cropped slightly at the sides by object-cover.
// The image falls back to fallbackSrc (a landscape one, letterboxed), then to a text tile.
// With `onOpen`, a plain click opens the poster's card in the room; `href` (TMDB, Steam,
// IGDB) still works for a modifier or middle click, like RouteLink.
const isPlainClick = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

export default function PosterCard({ title, subtitle, src, fallbackSrc, small, href, onOpen, badge, meta, rating, note }) {
  const [failures, setFailures] = useState(0)
  // In a carousel's duplicate copy: still clickable, but not a Tab stop.
  const isCopy = use(CarouselCopyContext)
  const { isFallback, ...source } = tileSources({ src, small, fallbackSrc }, TILE_SIZES)[failures] ?? {}

  const poster = (
    <div
      className="relative w-full overflow-hidden"
      style={{
        aspectRatio: '2 / 3',
        borderRadius: 10,
        backgroundColor: 'var(--color-surface-elevated)',
        border: '1px solid var(--color-border)',
      }}
    >
      {source.src ? (
        <img
          {...source}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailures((count) => count + 1)}
          className={`h-full w-full transition-transform duration-300 ease-(--ease-out) group-hover:scale-[1.03] ${isFallback ? 'object-contain' : 'object-cover'}`}
        />
      ) : (
        <div className="flex h-full items-end p-3">
          <span className="display-heading text-xl" style={{ color: 'var(--color-text-secondary)' }}>
            {title}
          </span>
        </div>
      )}

      {badge && (
        <span
          className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[0.6rem] font-medium uppercase tracking-[0.12em]"
          style={{ backgroundColor: 'rgba(15, 15, 15, 0.72)', color: '#f5f0eb' }}
        >
          {badge}
        </span>
      )}
      {meta && (
        <span
          className="absolute bottom-2 right-2 rounded-full px-2 py-0.5 text-[0.65rem] font-medium tabular-nums"
          style={{ backgroundColor: 'rgba(15, 15, 15, 0.72)', color: '#f5f0eb' }}
        >
          {meta}
        </span>
      )}
    </div>
  )

  return (
    <li className="group min-w-0">
      {onOpen && !href ? (
        <button type="button" className="block w-full cursor-pointer text-left" aria-haspopup="dialog" aria-label={title} tabIndex={isCopy ? -1 : undefined} onClick={onOpen}>
          {poster}
        </button>
      ) : href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={onOpen ? title : `${title} (opens in a new tab)`}
          aria-haspopup={onOpen ? 'dialog' : undefined}
          tabIndex={isCopy ? -1 : undefined}
          onClick={onOpen && ((event) => {
            if (!isPlainClick(event)) return
            event.preventDefault()
            onOpen()
          })}
        >
          {poster}
        </a>
      ) : (
        poster
      )}
      <div className="mt-2.5 min-w-0">
        <p className="poster-title truncate text-sm font-medium" style={{ color: 'var(--color-text)' }} title={title}>
          {title}
        </p>
        {(subtitle || rating != null) && (
          <p className="mt-0.5 flex items-center gap-2 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
            {subtitle && <span className="truncate">{subtitle}</span>}
            {rating != null && (
              <span className="inline-flex shrink-0 items-center gap-0.5" style={{ color: 'var(--color-accent)' }}>
                <Star size={11} strokeWidth={0} fill="currentColor" aria-hidden="true" />
                <span className="sr-only">Rated </span>
                {rating}
                <span className="sr-only"> out of 5</span>
              </span>
            )}
          </p>
        )}
        {note && (
          <p className="mt-1.5 line-clamp-3 text-xs leading-5" style={{ color: 'var(--color-text-secondary)' }}>
            {note}
          </p>
        )}
      </div>
    </li>
  )
}

// Shelves with more posters than fit in a row become a PosterCarousel: slow auto-scroll,
// hover/focus pauses, drag and a scrollbar to browse. "Show all" swaps to the full grid,
// which also covers WCAG 2.2.2 (moving content needs a way to stop it).
const ROTATE_MIN_ITEMS = 7

const GRID_CLASSES = 'grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-4 md:grid-cols-6'

// `title` names a shelf when a section has several (Gaming); `label` names it for screen
// readers when it has no visible title.
// `level` is the title's heading level (a shelf inside a subsection is an h4).
// The phone room starts each shelf with a single, still row of three posters.
// `heldCount`: how many posters it had when it first showed, if new ones will replace them. It
// keeps that height: one stays one, and a row stays a row with room for two-line titles.
export function PosterShelf({ title, label, description, children, footer, rotate = false, reverse = false, level = 3, compact = false, defaultExpanded = false, heldCount = 0, ...props }) {
  const Heading = `h${level}`
  const [showAll, setShowAll] = useState(defaultExpanded)
  const count = Array.isArray(children) ? children.length : 1
  const limit = heldCount === 1 ? 1 : 3
  const expandable = compact ? count > limit : rotate && count >= ROTATE_MIN_ITEMS
  const rotating = !compact && expandable && !showAll
  const visible = compact && expandable && !showAll ? children.slice(0, limit) : children

  return (
    <div className={compact ? 'mobile-posters' : 'mt-10 first:mt-0'} {...props}>
      <div className="poster-heading mb-4 flex items-baseline justify-between gap-4">
        {title ? (
          <Heading className={compact && level === 3 ? 'text-xl font-semibold tracking-tight' : 'eyebrow text-(--color-text-secondary)'}>
            {title}
          </Heading>
        ) : (
          <span />
        )}
        <div className="flex items-baseline gap-4">
          {description && (
            <p className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              {description}
            </p>
          )}
          {expandable && (
            <button
              type="button"
              onClick={() => setShowAll((previous) => !previous)}
              aria-expanded={showAll}
              aria-label={compact ? (showAll ? `Collapse ${title ?? label}` : `Show all ${count} ${title ?? label}`) : undefined}
              className="hover-accent cursor-pointer text-[0.7rem] uppercase tracking-[0.12em] underline-offset-4 hover:underline"
              style={{ color: compact ? 'var(--color-accent)' : 'var(--color-text)' }}
            >
              {/* Both labels share one grid cell, so the toggle keeps one width under the pointer. */}
              <span className="inline-grid">
                <span className="[grid-area:1/1]">{showAll ? 'Collapse' : `Show all ${count}`}</span>
                <span className="invisible [grid-area:1/1]" aria-hidden="true">{showAll ? `Show all ${count}` : 'Collapse'}</span>
              </span>
            </button>
          )}
        </div>
      </div>

      {rotating ? (
        <PosterCarousel reverse={reverse} label={`${title ?? label}, ${count} posters`}>
          {children}
        </PosterCarousel>
      ) : (
        <ul className={compact ? `grid grid-cols-3 gap-x-3 gap-y-5${showAll ? ' poster-reveal' : ''}${heldCount > 1 ? ' [&_.poster-title]:min-h-[2lh]' : ''}` : GRID_CLASSES}>
          {visible}
          {/* A lone poster has a layout of its own, which is shorter. */}
          {heldCount > 1 && count === 1 && <li aria-hidden="true" />}
        </ul>
      )}
      {footer}
    </div>
  )
}
