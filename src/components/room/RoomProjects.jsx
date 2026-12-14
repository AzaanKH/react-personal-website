import { ArrowUpRight, Play } from 'lucide-react'
import { objectById } from '../../data/room'
import { projects } from '../../data/projects'
import ProjectIcon from '../projects/ProjectIcon'
import RouteLink from '../RouteLink'

const football = projects.filter(({ slug }) => slug === 'draft-assistant' || slug === 'start-sit')

export default function RoomProjects({ onNavigate, onOpen, active, preview, sports = false }) {
  const entries = sports ? football : projects
  return (
    <nav aria-label={sports ? 'Fantasy football projects' : 'Project case studies'} className="room-projects">
      {entries.map(project => {
        const demo = objectById(project.slug)
        return (
          <div key={project.slug} className="room-project-row">
            <RouteLink className="clay-project" to="projects" slug={project.slug}
              onNavigate={onNavigate} data-active={active === project || undefined}
              onFocus={() => preview?.(project)}
              onPointerMove={event => {
                // Opening the desk scrolls a new list under the stationary pointer.
                if (event.pointerType === 'mouse' && (event.movementX || event.movementY)) preview?.(project)
              }}>
              <ProjectIcon slug={project.slug} />
              <span>{project.name}<small>{project.short}</small></span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </RouteLink>
            {demo?.stage.type === 'clip' && (
              <button className="desk-demo" type="button" data-object={demo.id} aria-label={demo.title}
                aria-haspopup="dialog" onClick={() => onOpen(demo.id)}>
                <Play size={14} aria-hidden="true" /> Demo
              </button>
            )}
          </div>
        )
      })}
    </nav>
  )
}
