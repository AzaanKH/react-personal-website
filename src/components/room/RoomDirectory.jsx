import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { openFacts, projects } from '../../data/projects'
import { BLOG, WALLS } from '../../data/room'
import { collectionHash } from '../../studio/collections'
import AreaIcon from '../../studio/AreaIcon'
import ProjectIcon from '../projects/ProjectIcon'
import RouteLink from '../RouteLink'

// What's in the room, beside it on Home (below it on a phone): the projects, then the rest of
// it. A project's row opens it on its screen (`onOpenProject`). It's a link to the case study
// for a new tab, and where there is no 3D. `lit` is the project being pointed at, here or in
// the room. `tour` is the phone's button for the tour. A phone has no heading over the areas, so
// that everything fits on its screen.
export default function RoomDirectory({ select, setPointing, lit, setLit, onOpenProject, onNavigate, phone, tour }) {
  const mouse = run => event => { if (event.pointerType === 'mouse') run() }
  const Mark = onOpenProject ? ChevronRight : ArrowUpRight
  return (
    <div className="room-directory" data-phone={phone || undefined}>
      <section aria-labelledby="room-projects" data-tour="projects">
        <div className="room-directory-head">
          <h2 id="room-projects">Projects</h2>
          {tour}
        </div>
        <ul>
          {projects.map(project => (
            <li key={project.slug}>
              <RouteLink to="projects" slug={project.slug} data-project={project.slug} data-lit={lit === project.slug || undefined}
                onNavigate={onOpenProject ? () => onOpenProject(project) : onNavigate}
                onPointerEnter={mouse(() => setLit(project.slug))} onPointerLeave={() => setLit(null)}
                // Not on a phone: focus comes back here after a swipe back, and the room has to look as it did.
                onFocus={event => { if (!phone && event.target.matches(':focus-visible')) setLit(project.slug) }} onBlur={() => setLit(null)}>
                <ProjectIcon slug={project.slug} size={20} />
                <span><strong>{openFacts(project).name}</strong><small>{project.inRoom.subtitle}</small></span>
                <Mark size={18} aria-hidden="true" />
              </RouteLink>
            </li>
          ))}
        </ul>
      </section>
      {!phone && <h2 className="room-directory-rest">Around the room</h2>}
      <nav aria-label="Around the room" data-tour="walls">
        {WALLS.filter(({ id }) => id !== 'desk').map(({ id, name }) => (
          <a key={id} href={collectionHash(id)} data-view={id}
            onPointerEnter={mouse(() => setPointing(id))} onPointerLeave={() => setPointing(null)}
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              select(id)
            }}>
            <AreaIcon id={id} size={18} />{name}
          </a>
        ))}
        <RouteLink to="blog" onNavigate={onNavigate}
          onPointerEnter={mouse(() => setPointing(BLOG.id))} onPointerLeave={() => setPointing(null)}>
          <AreaIcon id={BLOG.id} size={18} />{BLOG.name}
        </RouteLink>
      </nav>
    </div>
  )
}
