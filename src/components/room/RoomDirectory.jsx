import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { openFacts, projects } from '../../data/projects'
import ProjectIcon from '../projects/ProjectIcon'
import RouteLink from '../RouteLink'
import AreaNote from './AreaNote'
import ResumeLink from './ResumeLink'

// The projects, beside the room on Home. The room's own labels lead to the rest of it. A
// project's row opens it on its screen (`onOpenProject`). It's a link to the case study for a new
// tab, and where there is no 3D. `lit` is the project being pointed at, here or in the room.
// `near` is the area whose label is being pointed at: on a computer, a note on it takes their place.
// An upright phone shows only the résumé under the room: its projects are behind the room's
// Projects label, and listed here only without 3D (home.css).
export default function RoomDirectory({ lit, setLit, onOpenProject, onNavigate, phone, near }) {
  const Mark = onOpenProject ? ChevronRight : ArrowUpRight
  return (
    <div className="room-directory">
      {near && near !== 'desk' && <AreaNote area={near} />}
      <section aria-labelledby="room-projects">
        <h2 id="room-projects">Projects</h2>
        <ul>
          {projects.map(project => (
            <li key={project.slug}>
              <RouteLink to="projects" slug={project.slug} data-project={project.slug} data-lit={lit === project.slug || undefined}
                onNavigate={onOpenProject ? () => onOpenProject(project) : onNavigate}
                onPointerEnter={event => { if (event.pointerType === 'mouse') setLit(project.slug) }} onPointerLeave={() => setLit(null)}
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
      {/* In the prerendered page too, which is the desktop's: a computer has its own above the list. */}
      <ResumeLink className="on-phone" />
    </div>
  )
}
