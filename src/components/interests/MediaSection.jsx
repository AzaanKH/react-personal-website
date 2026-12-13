import { mediaObject } from '../../data/room'
import PosterCard, { PosterShelf } from './PosterCard'
import Section from './Section'

// `entries` come from src/data/interests.json (`list` is movies, shows, or anime), in
// display order. Written by `npm run add`; rating (0.5–5) and review are filled in by hand.
export default function MediaSection({ id, title, entries, reverse, onOpen, compact }) {
  const posters = (
    <PosterShelf compact={compact} title={compact ? title : undefined} label={title} rotate reverse={reverse}>
      {entries.map((entry) => {
        const card = mediaObject(id, entry)
        return (
          <PosterCard
            key={entry.tmdbId}
            title={entry.title}
            subtitle={entry.year}
            src={card.stage.src}
            href={card.href.url}
            onOpen={() => onOpen(card)}
            rating={entry.rating}
            note={entry.review}
          />
        )
      })}
    </PosterShelf>
  )

  return compact
    ? <section id={id} aria-label={title}>{posters}</section>
    : <Section id={id} title={title}>{posters}</Section>
}
