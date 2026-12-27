import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { m } from 'motion/react'
import { openFacts, projects } from '../../data/projects'
import { EASE_OUT, usePrefersReducedMotion } from '../../lib/motion'
import RouteLink from '../RouteLink'

// Keeps "0–1%" on one line: a browser may break after the dash.
const unbroken = text => text.replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2')

// What was pressed has gone, so focus follows to what it opened. PageTransition looks for
// data-page-focus when Back lands here from the case study.
function Title({ children }) {
  const heading = useRef(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  return <h2 ref={heading} tabIndex={-1} data-page-focus>{children}</h2>
}

// The project open in the room, beside its screen (below it on phones). Phones have Back in the
// bar above, so it's left out there. Without 3D there's no screen to go to (`onOpen` is
// undefined), so the next project is a link too.
export default function RoomProject({ project, onOpen, onClose, onNavigate, still }) {
  const reduced = usePrefersReducedMotion()
  const { summary, stat, measure, recording } = openFacts(project)
  const next = projects[(projects.indexOf(project) + 1) % projects.length]
  const onward = <>{openFacts(next).name} <ArrowRight size={17} aria-hidden="true" /></>
  return (
    <m.div key={project.slug} className="room-project"
      initial={still || reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: .32, ease: EASE_OUT, delay: .1 }}>
      {onClose && (
        <button type="button" className="room-project-back" onClick={onClose}>
          <ArrowLeft size={17} aria-hidden="true" /> Back to projects
        </button>
      )}
      <Title>{project.name}</Title>
      <p>{summary}.</p>
      <p className="room-project-stat"><b>{unbroken(stat)}</b> {unbroken(measure)}</p>
      <div className="room-keys">
        <RouteLink to="projects" slug={project.slug} onNavigate={onNavigate} className="clay-key room-key is-main">
          Read case study <ArrowRight size={17} aria-hidden="true" />
        </RouteLink>
        {onOpen
          ? <button type="button" className="clay-key room-key" onClick={() => onOpen(next)}>{onward}</button>
          : <RouteLink to="projects" slug={next.slug} onNavigate={onNavigate} className="clay-key room-key">{onward}</RouteLink>}
      </div>
      {recording && (
        <figure>
          <video src={recording.src} poster={recording.poster} width={recording.width} height={recording.height}
            controls muted playsInline preload="none" aria-label={recording.label} />
          <figcaption>A recording of the real app</figcaption>
        </figure>
      )}
    </m.div>
  )
}
