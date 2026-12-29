import { WALLS } from '../../data/room'
import { posts } from '../../lib/posts'
import useCurrentRead from '../../lib/currentRead'
import { useSeattleClock } from '../../lib/seattleTime'
import useWeather from '../../hooks/useWeather'

function Shelf() {
  const read = useCurrentRead()
  if (!read) return 'The books, films and games I keep coming back to'
  return <>I’m reading <b>{read.title}</b>{read.progress ? `, ${read.progress}% in` : ''}</>
}

function Seattle() {
  const now = useSeattleClock()
  const { temp, text } = useWeather()
  return <><b>{now ? now.label : 'Home'}</b>{temp != null && `, ${Math.round(temp)}°F${text ? ` and ${text.toLowerCase()}` : ''}`}</>
}

const NOTES = {
  shelf: Shelf,
  window: Seattle,
  screen: () => <>Every game, film and show I track, and my <b>fantasy season</b></>,
  notebook: () => <>Latest post: <b>{posts[0].title}</b></>,
}

// What's behind the label being pointed at, in the place of the projects beside a computer's map.
// Hidden from screen readers: the label says where it goes, and the projects are still listed.
export default function AreaNote({ area }) {
  const Note = NOTES[area]
  return (
    <div className="area-note" aria-hidden="true" key={area}>
      <p className="area-note-name">{WALLS.find(({ id }) => id === area).name}</p>
      <p><Note /></p>
    </div>
  )
}
