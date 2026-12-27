import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { projects } from '../../data/projects'
import ProjectIcon from '../projects/ProjectIcon'
import RouteLink from '../RouteLink'

const football = projects.filter(({ slug }) => slug === 'draft-assistant' || slug === 'start-sit')

// Each row opens its project on its screen (`onOpenProject`) and has a link straight to the case
// study. Pointing at a row brings that screen forward (`lit`). Without 3D the whole row is the link.
export default function RoomProjects({ onNavigate, onOpenProject, lit, setLit, sports = false }) {
  const entries = sports ? football : projects
  return (
    <nav aria-label={sports ? 'Fantasy football projects' : 'Project case studies'} className="room-projects">
      {entries.map(project => {
        const look = {
          className: 'clay-project',
          'data-active': lit === project.slug || undefined,
          onFocus: event => { if (event.target.matches(':focus-visible')) setLit?.(project.slug) },
          onBlur: () => setLit?.(null),
          onPointerMove: event => {
            // Opening the list puts it under the stationary pointer.
            if (event.pointerType === 'mouse' && (event.movementX || event.movementY)) setLit?.(project.slug)
          },
          onPointerLeave: () => setLit?.(null),
        }
        const about = (
          <>
            <ProjectIcon slug={project.slug} />
            <span>{project.name}<small>{project.inRoom.subtitle}</small></span>
          </>
        )
        return (
          <div key={project.slug} className="room-project-row">
            {onOpenProject ? (
              <>
                <button type="button" {...look} data-project={project.slug} onClick={() => onOpenProject(project)}>
                  {about}
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
                <RouteLink className="room-project-study" to="projects" slug={project.slug} onNavigate={onNavigate}>
                  Case study<span className="sr-only">: {project.name}</span>
                </RouteLink>
              </>
            ) : (
              <RouteLink {...look} to="projects" slug={project.slug} onNavigate={onNavigate}>
                {about}
                <ArrowUpRight size={16} aria-hidden="true" />
              </RouteLink>
            )}
          </div>
        )
      })}
    </nav>
  )
}
