import { ArrowLeft } from 'lucide-react'
import { motion } from 'motion/react'
import { openFacts, projects } from '../../data/projects'
import { EASE_OUT, usePrefersReducedMotion } from '../../lib/motion'
import { Actions, Stat, Title } from '../home/OpenProject'

// The project open on the desk, beside its screen (below it on phones): what Home says about
// it, with the same buttons. Phones have Back in the bar above, so it's left out there.
export default function RoomProject({ project, onOpen, onClose, onNavigate, still }) {
  const reduced = usePrefersReducedMotion()
  const { summary, recording } = openFacts(project)
  const next = projects[(projects.indexOf(project) + 1) % projects.length]
  return (
    <motion.div key={project.slug} className="room-project"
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
      <Stat project={project} />
      <Actions project={project} next={next} onOpen={onOpen} onNavigate={onNavigate} />
      {recording && (
        <figure>
          <video src={recording.src} poster={recording.poster} width={recording.width} height={recording.height}
            controls muted playsInline preload="none" aria-label={recording.label} />
          <figcaption>A recording of the real app</figcaption>
        </figure>
      )}
    </motion.div>
  )
}
