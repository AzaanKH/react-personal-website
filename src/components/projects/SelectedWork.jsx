import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { projects } from '../../data/projects'
import RouteLink from '../RouteLink'
import { ProjectPicture } from './ProjectVisual'

const featured = projects.filter((project) => project.featured)

// Home's work below the room: the projects marked `featured`, each a large picture that
// opens that project's page. The full list, with its hover pictures, is /projects. The hero
// leaves the top of this section in view (--peek in studio.css).
//
// Opening a project notes it in Home's own history entry, so Back returns to that picture
// (scrolled to, and focused by PageTransition) while a fresh visit to Home starts at the top.
export default function SelectedWork({ onNavigate }) {
  const [returnSlug] = useState(() => (typeof window === 'undefined' ? null : window.history.state?.featured))
  const returnTo = useRef(null)
  // Not a layout effect: App's scroll reset on a page change runs after those.
  useEffect(() => {
    returnTo.current?.scrollIntoView?.({ block: 'center' })
  }, [])

  const openProject = (page, slug, options) => {
    window.history.replaceState({ ...window.history.state, featured: slug }, '')
    onNavigate(page, slug, options)
  }

  return (
    <section className="home-work" aria-labelledby="home-work-title">
      <div className="home-work-head">
        <h2 id="home-work-title" className="display-heading">Selected work</h2>
        <RouteLink to="projects" onNavigate={onNavigate} className="hover-accent">
          All {projects.length} projects <ArrowRight size={16} aria-hidden="true" />
        </RouteLink>
      </div>
      <ul>
        {featured.map((project) => (
          <li key={project.slug} ref={project.slug === returnSlug ? returnTo : undefined}>
            <RouteLink
              to="projects"
              slug={project.slug}
              onNavigate={openProject}
              data-page-focus={project.slug === returnSlug || undefined}
              className="home-feature"
            >
              <ProjectPicture project={project} />
              <h3>{project.name}</h3>{' '}
              <p>{project.featured.summary}</p>{' '}
              <p className="home-feature-result">{project.featured.result}</p>{' '}
              <span className="home-feature-more">Read case study <ArrowRight size={16} aria-hidden="true" /></span>
            </RouteLink>
          </li>
        ))}
      </ul>
      <p className="home-contact">
        If you’re hiring, I’d like to hear about it.{' '}
        <RouteLink to="contact" onNavigate={onNavigate}>Contact me <ArrowRight size={16} aria-hidden="true" /></RouteLink>
      </p>
    </section>
  )
}
