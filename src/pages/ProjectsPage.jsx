import { useEffect, useState } from 'react'
import { m } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react'
import { GithubIcon } from '../components/BrandIcons'
import HoverPreview from '../components/HoverPreview'
import RouteLink from '../components/RouteLink'
import ArchitectureFlow from '../components/projects/ArchitectureFlow'
import { Zoomable } from '../components/blog/Figure'
import { ProjectPreview, ProjectThumb, ProofVisual } from '../components/projects/ProjectVisual'
import { projects } from '../data/projects'
import { EASE_OUT } from '../lib/motion'
import { previewSource } from '../lib/screenshots'

const previewImages = () => projects.flatMap(({ screenshot }) => (screenshot.type === 'image' ? [previewSource(screenshot)] : []))

// The list of projects, each row a link to that project's page. With a mouse and the width
// for it (`mouse-list`, index.css) a row's picture follows the cursor (HoverPreview); on
// phones and tablets it sits in the row. Coming back from a
// project, focus lands on its row (PageTransition focuses [data-page-focus]).
let lastViewed = null

// Same query as the `mouse-list` variant: narrower, each row already shows its picture.
const MOUSE_LIST = '(width >= 48rem) and (hover: hover) and (pointer: fine)'

function ProjectIndex({ onNavigate }) {
  const [returnSlug] = useState(() => lastViewed)
  useEffect(() => {
    lastViewed = null
  }, [])

  return (
    <HoverPreview
      as="nav"
      aria-label="Project index"
      className="project-index"
      media={MOUSE_LIST}
      preload={previewImages}
      render={(slug) => {
        const project = projects.find((entry) => entry.slug === slug)
        return project ? <ProjectPreview project={project} /> : null
      }}
    >
      <ol>
        {projects.map((project) => (
          <li key={project.slug}>
            <RouteLink
              to="projects"
              slug={project.slug}
              onNavigate={onNavigate}
              data-preview={project.slug}
              data-page-focus={project.slug === returnSlug || undefined}
              className="preview-row group grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-5 mouse-list:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] mouse-list:gap-6 mouse-list:py-6"
            >
              <span className="flex min-w-0 flex-col gap-1 mouse-list:contents">
                <span className="font-semibold group-hover:text-(--color-accent) mouse-list:text-xl">{project.name}</span>
                <span className="text-sm text-(--color-text-secondary) mouse-list:text-base">{project.short}</span>
              </span>
              <ProjectThumb project={project} className="mouse-list:hidden" />
              <ChevronRight size={18} aria-hidden="true" />
            </RouteLink>
          </li>
        ))}
      </ol>
    </HoverPreview>
  )
}

// Problem → Build → Result as one story. Build can carry a few key decisions as bullets,
// so there is a single place for "what was built" and nothing to repeat elsewhere.
function CaseStudy({ steps }) {
  return (
    <ol className="relative">
      {steps.map((step, index) => (
        <m.li
          key={step.label}
          className="grid gap-1 pb-5 last:pb-0 md:grid-cols-[112px_minmax(0,1fr)] md:gap-6"
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.05 + index * 0.07, duration: 0.3, ease: EASE_OUT }}
        >
          <h3 className="font-semibold">{step.label}</h3>
          <div>
            <p className="text-sm leading-6">{step.text}</p>
            {step.points && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-(--color-text-secondary)">
                {step.points.map((point) => <li key={point}>{point}</li>)}
              </ul>
            )}
          </div>
        </m.li>
      ))}
    </ol>
  )
}

function ProjectLink({ href, label, primary, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} (opens in a new tab)`}
      className={primary ? 'page-action is-primary' : 'page-action'}
    >
      {children}
    </a>
  )
}

function AnimationToggle({ paused, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="page-action sm:min-w-46"
    >
      {paused ? <Play size={13} strokeWidth={1.75} aria-hidden="true" /> : <Pause size={13} strokeWidth={1.75} aria-hidden="true" />}
      {paused ? 'Play animation' : 'Pause animation'}
    </button>
  )
}

function ProjectLinks({ project, animationPaused, onToggleAnimation }) {
  const animated = project.screenshot.type === 'notch'
  if (!project.demo && !project.repo && !project.reference && !animated) return null

  return (
    <div className="project-actions grid max-w-full grid-flow-col auto-cols-fr gap-2">
      {project.demo && (
        <ProjectLink href={project.demo} label={`Open demo for ${project.name}`} primary>
          Open demo
          <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
        </ProjectLink>
      )}
      {project.repo && (
        <ProjectLink href={project.repo} primary={!project.demo} label={`View code for ${project.name} on GitHub`}>
          <GithubIcon size={14} strokeWidth={1.5} aria-hidden="true" />
          View code
        </ProjectLink>
      )}
      {/* For work whose source can't be linked (coursework): the public spec it was built to. */}
      {project.reference && (
        <ProjectLink href={project.reference.href} primary={!project.demo && !project.repo} label={`${project.name}: ${project.reference.label}`}>
          {project.reference.label}
          <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
        </ProjectLink>
      )}
      {animated && (
        <AnimationToggle paused={animationPaused} onToggle={onToggleAnimation} />
      )}
    </div>
  )
}

// How wide a screenshot opens: all of it on a laptop, and readable while panning on a phone.
const FULL_WIDTH = 1250

function ProjectGallery({ gallery }) {
  // Two up from sm (an odd last one takes the full row) and three up from lg, so the
  // screenshots don't push the case study a screen down; each opens at full size, where
  // app text is readable.
  return (
    <div className="project-gallery mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {gallery.map((image) => (
        <figure key={image.src} className="sm:max-lg:last:odd:col-span-2">
          <div className="overflow-hidden" style={{ border: '1px solid var(--color-border)', borderRadius: 10 }}>
            <Zoomable
              image={{ src: image.src, alt: image.alt, width: FULL_WIDTH, height: Math.round((FULL_WIDTH * image.height) / image.width) }}
              label={image.caption}
            />
          </div>
          <figcaption className="mt-2 text-xs leading-5" style={{ color: 'var(--color-text-secondary)' }}>
            {image.caption}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

// Previous and next project, so the case studies can be read in a row.
function ProjectPager({ index, onNavigate }) {
  const prev = projects[index - 1]
  const next = projects[index + 1]
  const cell = (project, label, align) => (
    <RouteLink
      to="projects"
      slug={project.slug}
      onNavigate={onNavigate}
      className={`preview-row group flex flex-col gap-1.5 py-3 ${align === 'end' ? 'items-end text-right sm:col-start-2' : 'items-start'}`}
    >
      <span className="text-sm inline-flex items-center gap-2" style={{ color: 'var(--color-text-secondary)' }}>
        {align === 'end' ? <>{label} <ArrowRight size={14} aria-hidden="true" /></> : <><ArrowLeft size={14} aria-hidden="true" /> {label}</>}
      </span>
      <span className="font-semibold transition-colors group-hover:text-(--color-accent)" style={{ color: 'var(--color-text)' }}>
        {project.name}
      </span>
    </RouteLink>
  )
  return (
    <nav aria-label="More projects" className="mt-12 grid gap-3 border-t pt-8 sm:grid-cols-2" style={{ borderColor: 'var(--color-border)' }}>
      {prev && cell(prev, 'Previous', 'start')}
      {next && cell(next, 'Next', 'end')}
    </nav>
  )
}

// /projects/<slug>: one project's page. Its own history entry, so Back (the link, the
// browser, or a swipe) returns to the list.
function ProjectDetail({ project, onNavigate }) {
  const index = projects.indexOf(project)
  const [animationPaused, setAnimationPaused] = useState(false)
  useEffect(() => {
    lastViewed = project.slug
  }, [project.slug])

  return (
    <article className="page-shell projects-page project-page pt-4 md:pt-8 pb-12">
      <RouteLink
        to="projects"
        back
        onNavigate={onNavigate}
        className="text-sm hover-accent inline-flex items-center gap-2"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        <ArrowLeft size={14} aria-hidden="true" /> All projects
      </RouteLink>

      <header className="project-hero mt-8 grid grid-cols-1 gap-6 border-b pb-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]" style={{ borderColor: 'var(--color-border)' }}>
        <div className="project-summary">
          <h1 className="font-display">{project.name}</h1>
          <p>{project.description}</p>
          <div className="project-highlight">
            {project.highlight}
            {project.method && <details className="mt-2 text-sm">
              <summary className="cursor-pointer underline underline-offset-4">How I measured accuracy</summary>
              <p>{project.method}</p>
            </details>}
          </div>
          <ProjectLinks
            project={project}
            animationPaused={animationPaused}
            onToggleAnimation={() => setAnimationPaused(!animationPaused)}
          />
        </div>
        <ProofVisual screenshot={project.screenshot} name={project.name} paused={animationPaused} />
      </header>

      <div className="project-details pt-8">
        {project.gallery && <ProjectGallery gallery={project.gallery} />}

        <section>
          <h2 className="display-heading mb-5 text-3xl">How I built it</h2>
          <CaseStudy steps={project.caseStudy} />
        </section>

        <section className="mt-10">
          <h2 className="display-heading mb-5 text-3xl">How it works</h2>
          <ArchitectureFlow flow={project.architecture} />
        </section>
      </div>

      <ProjectPager index={index} onNavigate={onNavigate} />
    </article>
  )
}

// /projects is the list; /projects/<slug> is that project's page. An unknown slug shows
// the list.
export default function ProjectsPage({ slug, onNavigate }) {
  const project = slug && projects.find((entry) => entry.slug === slug)
  if (project) return <ProjectDetail project={project} onNavigate={onNavigate} />

  return (
    <div className="page-shell projects-page pt-4 md:pt-8 pb-12">
      <h1 className="display-heading page-title mb-6 md:mb-10">Projects</h1>
      <ProjectIndex onNavigate={onNavigate} />
    </div>
  )
}
