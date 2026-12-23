import { useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { canDrive, planDrive, yardLine } from '../../lib/fantasySeason'
import './season.css'

// By games won, then games tied.
const RESULTS = {
  2: [['Lost both games', 'Tied one, lost one', 'Tied both games'], ['Won one, lost one', 'Won one, tied one'], ['Won both games']],
  1: [['Lost', 'Tied'], ['Won']],
}
// A bye has no game, unless the median is one.
const resultOf = ({ wins, ties, games }) => RESULTS[games]?.[wins][ties] ?? 'No game'
const points = (value) => value.toFixed(1)

const listed = new Intl.ListFormat('en')

const describeWeek = (entry) =>
  `Week ${entry.week}: ${points(entry.points)} points, league median ${points(entry.median)}. ${resultOf(entry)}.`

// Every finished week's score as a bar, with a tick at the league's median. Pointing at the
// chart, or the arrow keys, reads out a week; it starts on the best one. `onReplay` plays the
// season again on the TV, where there is one.
export default function SeasonWeeks({ summary, onReplay }) {
  const { weeks, medianGames, missing } = summary
  const best = weeks.reduce((top, entry, i) => (entry.points > weeks[top].points ? i : top), 0)
  const [picked, setPicked] = useState(null)
  // A mouse that leaves takes its own pick with it, not one made with the keys.
  const byMouse = useRef(false)
  const at = Math.min(picked ?? best, weeks.length - 1)
  const shown = weeks[at]
  const most = Math.max(...weeks.flatMap((entry) => [entry.points, entry.median]))
  const above = weeks.filter((entry) => entry.beat).length
  const height = (value) => `${(value / most) * 100}%`

  const point = (event) => {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    setPicked(Math.max(0, Math.min(weeks.length - 1, Math.floor(((event.clientX - left) / width) * weeks.length))))
  }
  // A finger picks with a tap or a slide. One that sets off up or down is scrolling the page.
  const touched = useRef(null)
  const press = (event) => {
    touched.current = { x: event.clientX, y: event.clientY }
    byMouse.current = event.pointerType === 'mouse'
  }
  const move = (event) => {
    const from = touched.current
    if (event.pointerType === 'touch' && !from?.sliding) {
      if (!from || Math.abs(event.clientX - from.x) <= Math.abs(event.clientY - from.y)) return
      from.sliding = true
    }
    byMouse.current = event.pointerType === 'mouse'
    point(event)
  }
  const onKeyDown = (event) => {
    const next = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: weeks.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    byMouse.current = false
    setPicked(Math.max(0, Math.min(weeks.length - 1, next)))
  }

  return (
    <section className="season-weeks" aria-labelledby="season-weeks-heading">
      <div className="season-weeks-head">
        <h4 id="season-weeks-heading">Beat the league median in {above} of {weeks.length} weeks</h4>
        <p className="season-weeks-key">
          <span><i data-mark="above" />Beat it</span>
          <span><i />Didn’t</span>
          <span><i data-mark="median" />Median</span>
        </p>
      </div>
      <div
        className="season-chart"
        role="slider"
        tabIndex={0}
        aria-label="Weekly scores"
        aria-valuemin={weeks[0].week}
        aria-valuemax={weeks.at(-1).week}
        aria-valuenow={shown.week}
        aria-valuetext={describeWeek(shown)}
        onPointerDown={press}
        onPointerMove={move}
        onClick={point}
        onPointerLeave={() => { if (byMouse.current) setPicked(null) }}
        onKeyDown={onKeyDown}
      >
        {weeks.map((entry, i) => (
          <div key={entry.week} data-picked={i === at || undefined} data-above={entry.beat || undefined}>
            <span className="season-bar" style={{ height: height(entry.points) }} />
            <span className="season-median" style={{ bottom: height(entry.median) }} />
            <small>{entry.week}</small>
          </div>
        ))}
      </div>
      <p className="season-week">
        <strong>Week {shown.week}{at === best && ' · Best'}</strong>
        <span>{points(shown.points)} to the median’s {points(shown.median)}</span>
        <span>{resultOf(shown)}</span>
      </p>
      <div className="season-drive">
        {canDrive(summary) ? (
          <p>
            On the TV, the season is one drive. {medianGames
              ? 'Winning both of a week’s games gains 10 yards, losing both loses 7, and anything else gains 3.'
              : 'A win gains 10 yards, a tie 3, and a loss gives back 7.'} The ball is {yardLine(planDrive(summary).at)}.
          </p>
        ) : missing?.length > 0 && (
          <p>{missing.length === 1 ? 'Week' : 'Weeks'} {listed.format(missing.map(String))} couldn’t be loaded.</p>
        )}
        {onReplay && canDrive(summary) && (
          <button type="button" onClick={onReplay}><RotateCcw size={15} aria-hidden="true" /> Play it again</button>
        )}
      </div>
    </section>
  )
}

// Holds the chart's place until the weeks arrive, so nothing below it moves.
const SAMPLE = {
  medianGames: true, missing: [], playoffs: null,
  weeks: Array.from({ length: 14 }, (_, i) => ({ week: i + 1, points: 100, median: 100, wins: 2, ties: 0, games: 2 })),
}
export function SeasonWeeksPlaceholder({ onReplay }) {
  return (
    <div className="season-placeholder animate-pulse" aria-hidden="true" inert>
      <SeasonWeeks summary={SAMPLE} onReplay={onReplay} />
    </div>
  )
}
