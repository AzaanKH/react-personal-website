import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { planDrive, yardLine } from '../../lib/fantasySeason'
import './season.css'

const RESULTS = {
  2: ['Lost both games', 'Won one, lost one', 'Won both games'],
  1: ['Lost', 'Tied', 'Won'],
}
const resultOf = ({ wins, games }) => RESULTS[games]?.[games === 2 ? Math.ceil(wins) : wins * 2] ?? ''
const points = (value) => value.toFixed(1)

const describeWeek = (entry) =>
  `Week ${entry.week}: ${points(entry.points)} points, league median ${points(entry.median)}. ${resultOf(entry)}.`

// Every finished week's score as a bar, with a tick at the league's median. Pointing at the
// chart, or the arrow keys, reads out a week; it starts on the best one. `onReplay` plays the
// season again on the TV, where there is one.
export default function SeasonWeeks({ summary, onReplay }) {
  const { weeks, medianGames } = summary
  const best = weeks.reduce((top, entry, i) => (entry.points > weeks[top].points ? i : top), 0)
  const [picked, setPicked] = useState(null)
  const at = Math.min(picked ?? best, weeks.length - 1)
  const shown = weeks[at]
  const most = Math.max(...weeks.flatMap((entry) => [entry.points, entry.median]))
  const above = weeks.filter((entry) => entry.points > entry.median).length
  const height = (value) => `${(value / most) * 100}%`

  const point = (event) => {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    setPicked(Math.max(0, Math.min(weeks.length - 1, Math.floor(((event.clientX - left) / width) * weeks.length))))
  }
  const onKeyDown = (event) => {
    const next = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: weeks.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setPicked(Math.max(0, Math.min(weeks.length - 1, next)))
  }

  return (
    <section className="season-weeks" aria-labelledby="season-weeks-heading">
      <div className="season-weeks-head">
        <h4 id="season-weeks-heading">Beat the league median in {above} of {weeks.length} weeks</h4>
        <p className="season-weeks-key">
          <span><i data-mark="above" />Beat it</span>
          <span><i />Below it</span>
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
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={(event) => { if (event.pointerType === 'mouse') setPicked(null) }}
        onKeyDown={onKeyDown}
      >
        {weeks.map((entry, i) => (
          <div key={entry.week} data-picked={i === at || undefined} data-above={entry.points > entry.median || undefined}>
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
        <p>
          On the TV, the season is one drive. {medianGames
            ? 'Winning both of a week’s games gains 10 yards, one of them 3, and neither loses 7.'
            : 'A win gains 10 yards and a loss gives back 7.'} The ball is {yardLine(planDrive(summary).at)}.
        </p>
        {onReplay && (
          <button type="button" onClick={onReplay}><RotateCcw size={15} aria-hidden="true" /> Play it again</button>
        )}
      </div>
    </section>
  )
}
