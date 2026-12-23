import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { openFacts } from '../../data/projects'
import { EASE_OUT, usePrefersReducedMotion } from '../../lib/motion'
import RouteLink from '../RouteLink'

// Keeps "0–1%" on one line: a browser may break after the dash.
const unbroken = text => text.replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2')

// What a project says once Home has flown to it: a panel under the monitor, or the
// MacBook's notch, dropped from the top of the page (home.css). One that's open from the start
// (Back from its case study, or a swipe, which remounts this) is simply there.
export default function OpenProject({ project, ...props }) {
  const Frame = project?.featured.view === 'laptop' ? NotchPanel : MonitorPanel
  return (
    <AnimatePresence mode="wait" initial={false}>
      {project && <Frame key={project.slug} project={project} {...props} />}
    </AnimatePresence>
  )
}

// The Room opens projects with the same three parts (components/room/RoomProject.jsx).
export function Title({ children }) {
  const heading = useRef(null)
  // What was pressed has gone, so focus follows to what it opened. PageTransition
  // looks for data-page-focus when Back lands here from the case study.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  return <h2 ref={heading} tabIndex={-1} data-page-focus>{children}</h2>
}

export function Stat({ project }) {
  const { stat, measure } = openFacts(project)
  return <p className="home-panel-stat"><b>{unbroken(stat)}</b> {unbroken(measure)}</p>
}

// Without 3D there's no screen to go to (`onOpen` is undefined), so the next one is a link too.
export function Actions({ project, next, onOpen, onNavigate }) {
  const onward = <>{openFacts(next).name} <ArrowRight size={17} aria-hidden="true" /></>
  return (
    <div className="home-keys">
      <RouteLink to="projects" slug={project.slug} onNavigate={onNavigate} className="clay-key home-key is-main">
        Read case study <ArrowRight size={17} aria-hidden="true" />
      </RouteLink>
      {onOpen
        ? <button type="button" className="clay-key home-key" onClick={() => onOpen(next)}>{onward}</button>
        : <RouteLink to="projects" slug={next.slug} onNavigate={onNavigate} className="clay-key home-key">{onward}</RouteLink>}
    </div>
  )
}

function MonitorPanel({ project, ...actions }) {
  const { summary } = project.featured
  // Reduced motion shows it at once: Motion would keep the fade and its delay, and the bare
  // wall shows where the panel will be.
  const reduced = usePrefersReducedMotion()
  return (
    <motion.div className="home-panel"
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: .12 } }}
      transition={{ duration: .32, ease: EASE_OUT, delay: .2 }}>
      <Title>{project.name}</Title>
      <p>{summary}.</p>
      <Stat project={project} />
      <Actions project={project} {...actions} />
    </motion.div>
  )
}

// The page becomes the MacBook. The notch opens on NotchRouter's own spring and by its rule
// that content arrives once the outline has settled. Reduced motion shows it open.
const SPRING = { type: 'spring', duration: .55, bounce: .2 }
const SHUT = 'inset(0% 34% 88% 34% round 0px 0px 12px 12px)'
const OPEN = 'inset(0% 0% 0% 0% round 0px 0px 34px 34px)'

function NotchPanel({ project, ...actions }) {
  const reduced = usePrefersReducedMotion()
  const from = state => reduced ? false : state
  return (
    <motion.div className="home-menu-bar"
      initial={from({ opacity: 0 })}
      animate={{ opacity: 1, transition: { delay: .42, duration: .2 } }}
      exit={{ opacity: 0, transition: { duration: .12 } }}>
      <span aria-hidden="true">Finder</span>
      <span aria-hidden="true">Mon 9:41</span>
      <motion.div className="home-notch"
        initial={from({ clipPath: SHUT })}
        animate={{ clipPath: OPEN, transition: { ...SPRING, delay: .5 } }}>
        <motion.div
          initial={from({ opacity: 0, scale: .96, filter: 'blur(8px)' })}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', transition: { ...SPRING, delay: .66 } }}>
          <p className="home-notch-app"><i aria-hidden="true" /> {project.name}</p>
          <Title>{project.featured.summary}</Title>
          <p>{unbroken(project.featured.result)}</p>
          <Actions project={project} {...actions} />
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
