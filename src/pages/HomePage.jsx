import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeft, ArrowRight, Box, FileText } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from '../components/BrandIcons'
import OpenProject from '../components/home/OpenProject'
import RouteLink from '../components/RouteLink'
import { projects } from '../data/projects'
import { browserMoved, goBack } from '../lib/history'
import HomeRoom from '../studio/HomeRoom'

const featured = projects.filter((project) => project.featured)
const screens = featured.find((project) => project.featured.screens).featured.screens

// The project this history entry has open, if any.
function openInHistory() {
  if (typeof window === 'undefined') return null
  return featured.find(({ slug }) => slug === window.history.state?.open) ?? null
}

// One screen: the introduction and the featured projects' cards beside the 3D room. A card
// flies to where its project lives in the room, the left monitor or the MacBook, which takes
// over the window until "Back to room".
//
// Opening one adds a history entry (same URL, `state.open`), so the browser's Back and iOS's
// edge swipe close it, and Back from a case study returns to the project it was opened from.
export default function HomePage({ onNavigate }) {
  // `from` is the project last closed, whose card takes the focus. `swiped` says the browser
  // animated the last move itself (lib/history.js), so nothing here should; `swipes` counts them.
  const [{ open, from, swiped, swipes }, setView] = useState(() => ({ open: openInHistory(), from: null, swiped: false, swipes: 0 }))
  // Without 3D there is nothing to fly to: the cards go straight to the case studies.
  const [still, setStill] = useState(() => typeof window !== 'undefined' && !window.WebGL2RenderingContext)
  const [pointing, setPointing] = useState(false)
  const project = still ? null : open
  const cards = useRef(null)
  const leaving = useRef(false)

  useEffect(() => {
    const followHistory = (event) => {
      leaving.current = false
      const swiped = browserMoved(event)
      const follow = () => setView((view) => ({
        open: openInHistory(), from: view.open?.slug ?? view.from, swiped, swipes: view.swipes + swiped,
      }))
      if (swiped) flushSync(follow)
      else follow()
    }
    window.addEventListener('popstate', followHistory)
    return () => window.removeEventListener('popstate', followHistory)
  }, [])
  useEffect(() => {
    if (!project && from) cards.current.querySelector(`[data-slug="${from}"]`)?.focus()
  }, [project, from])

  const show = (next) => {
    const state = { ...window.history.state, open: next.slug }
    if (project) window.history.replaceState(state, '')
    else window.history.pushState(state, '')
    setPointing(false)
    setView({ open: next, from: null, swiped: false, swipes })
  }
  // The entry before an open project is always Home's room. Once per press: a second Back
  // would leave the page.
  const close = () => {
    if (leaving.current) return
    leaving.current = true
    goBack()
  }
  useEffect(() => {
    if (!project) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented) close()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [project])

  const next = project && featured[(featured.indexOf(project) + 1) % featured.length]
  return (
    <div className="home-page" data-open={project?.featured.view} data-swiped={swiped || undefined}>
      <div className="home-room">
        <HomeRoom view={project?.featured.view} screens={screens} pointing={pointing} still={swiped}
          onStill={() => setStill(true)}
          onAsk={() => show(featured.find((item) => item.featured.view === 'laptop'))} />
      </div>

      <section className="home-words" inert={Boolean(project)}>
        <h1 aria-label="Azaan Khalfe">Azaan <em>Khalfe<span>.</span></em></h1>
        <p className="home-intro">Software engineer building developer tools and fantasy football models. Previously an intern at Microsoft.</p>
        <p className="home-status">Open to software engineering roles now.</p>
        <div className="home-keys">
          <RouteLink to="projects" onNavigate={onNavigate} className="clay-key home-key is-main">
            All {projects.length} projects <ArrowRight size={17} aria-hidden="true" />
          </RouteLink>
          <RouteLink to="room" onNavigate={onNavigate} className="clay-key home-key">
            <Box size={17} aria-hidden="true" /> Explore room
          </RouteLink>
        </div>
        <div className="home-socials">
          <a href="https://github.com/AzaanKH" target="_blank" rel="noopener noreferrer" aria-label="GitHub"><GithubIcon size={19} /></a>
          <a href="https://www.linkedin.com/in/azaan-khalfe-43b90b221/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><LinkedinIcon size={19} /></a>
          <a href="/Azaan_Resume.pdf" target="_blank" rel="noopener noreferrer"><FileText size={16} aria-hidden="true" /> Résumé</a>
        </div>
      </section>

      <ul ref={cards} className="home-cards" aria-label="Featured projects" inert={Boolean(project)}>
        {featured.map((item) => (
          <li key={item.slug}>
            <ProjectCard project={item} returned={!project && item.slug === from}
              onNavigate={still ? onNavigate : () => show(item)}
              onPoint={item.featured.view === 'laptop' ? setPointing : undefined} />
          </li>
        ))}
      </ul>

      <OpenProject key={swipes} project={project} next={next} onOpen={show} onNavigate={onNavigate} />
      {project && (
        <button type="button" className="clay-key home-key home-back" onClick={close}>
          <ArrowLeft size={17} aria-hidden="true" /> Back to room
        </button>
      )}
    </div>
  )
}

// A link to the case study, so it works without JavaScript or 3D and opens in a new tab;
// a plain click opens the project in the room. PageTransition looks for data-page-focus.
function ProjectCard({ project, returned, onNavigate, onPoint }) {
  const { name, view, stat, short } = project.featured
  return (
    <RouteLink to="projects" slug={project.slug} onNavigate={onNavigate} className="home-card" data-slug={project.slug}
      data-page-focus={returned || undefined}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') onPoint?.(true) }}
      onPointerLeave={() => onPoint?.(false)}>
      <span className="home-mini" data-view={view} aria-hidden="true">
        <i>{view === 'laptop' ? <s /> : <img src={project.screenshot.src} alt="" width="480" height="300" loading="lazy" decoding="async" />}</i>
      </span>
      <span className="home-card-text">
        <b>{name}</b> <strong>{stat}</strong> <span>{short}</span>
      </span>
    </RouteLink>
  )
}
