import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  GitBranch,
  Layers,
  Pause,
  Play,
} from 'lucide-react'
import { GithubIcon } from '../components/BrandIcons'
import HoverPreview from '../components/HoverPreview'
import RouteLink from '../components/RouteLink'
import ProjectIcon from '../components/projects/ProjectIcon'
import ArchitectureFlow from '../components/projects/ArchitectureFlow'
import NotchDemo from '../components/projects/NotchDemo'
import { projects } from '../data/projects'
import { EASE_OUT } from '../lib/motion'

function ProofVisual({ screenshot, name, paused }) {
  if (screenshot.type === 'notch') return <NotchDemo caption={screenshot.caption} paused={paused} />

  if (screenshot.type === 'image') {
    return (
      // The image never sets the card's height: below lg the frame is a fixed 16:10 box,
      // and from lg it stretches to the text column. Tall crops show their top.
      <div
        className="relative aspect-16/10 min-h-[190px] overflow-hidden lg:aspect-auto lg:h-full"
        style={{
          backgroundColor: screenshot.background ?? 'var(--color-surface-elevated)',
          border: '1px solid var(--color-border)',
          borderRadius: 10,
        }}
      >
        <img
          src={screenshot.src}
          alt={screenshot.alt}
          width={screenshot.width}
          height={screenshot.height}
          loading="lazy"
          decoding="async"
          className={`absolute inset-0 h-full w-full ${screenshot.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
          style={{ objectPosition: screenshot.position ?? 'center' }}
        />
        <div
          className="absolute inset-x-0 bottom-0 px-4 py-3"
          style={{
            background: 'linear-gradient(to top, rgba(0,0,0,0.68), transparent)',
            color: '#fff',
          }}
        >
          <p className="text-xs uppercase tracking-[0.16em]">{screenshot.caption ?? 'Screenshot'}</p>
        </div>
      </div>
    )
  }

  return (
    <PanelFrame title={screenshot.title} status={screenshot.status} label={`${name}: ${screenshot.title}`}>
      {screenshot.type === 'quorum' ? <QuorumDiagram {...screenshot} /> : <TerminalSession session={screenshot.session} />}
    </PanelFrame>
  )
}

// A project's picture at a fixed width: the screenshot at its own shape (portrait ones
// narrower), or the drawn panel laid out at 480px and scaled down. The index's hover card
// uses it from md up; phones, which have no hover, get a small one in each row instead.
const PREVIEW_WIDTH = 280
const PANEL = { width: 480, height: 300 }

function ProjectPreview({ project, width = PREVIEW_WIDTH, thumb = false }) {
  const shot = project.screenshot
  if (shot.type === 'image') {
    if (thumb) {
      return (
        <img src={shot.src} alt="" width={width} height={Math.round((width * PANEL.height) / PANEL.width)}
          loading="lazy" decoding="async" className="h-full w-full object-cover"
          style={{ objectPosition: shot.position ?? 'top', backgroundColor: shot.background ?? 'var(--color-surface)' }} />
      )
    }
    const w = shot.height > shot.width ? 190 : width
    return (
      <img
        src={shot.src}
        alt=""
        width={w}
        height={Math.round((w * shot.height) / shot.width)}
        className="object-contain"
        style={{ backgroundColor: shot.background ?? 'var(--color-surface)' }}
      />
    )
  }
  const scale = width / PANEL.width
  return (
    <div style={{ width, height: PANEL.height * scale }}>
      <div style={{ ...PANEL, scale: String(scale), transformOrigin: '0 0' }}>
        {/* A thumbnail holds still: five cycling notches in a list would be noise. */}
        <ProofVisual screenshot={shot} name={project.name} paused={thumb} />
      </div>
    </div>
  )
}

const previewImages = projects.flatMap(({ screenshot }) => (screenshot.type === 'image' ? [screenshot.src] : []))
const THUMB_WIDTH = 104

// The list of projects, each row a link to that project's page. From md up a row's picture
// follows the cursor (HoverPreview); on phones it sits in the row. Coming back from a
// project, focus lands on its row (PageTransition focuses [data-page-focus]).
let lastViewed = null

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
      preload={previewImages}
      render={(slug) => {
        const project = projects.find((entry) => entry.slug === slug)
        return project ? <ProjectPreview project={project} /> : null
      }}
    >
      <ol>
        {projects.map((project, i) => (
          <li key={project.slug}>
            <RouteLink
              to="projects"
              slug={project.slug}
              onNavigate={onNavigate}
              data-preview={project.slug}
              data-page-focus={project.slug === returnSlug || undefined}
              className="preview-row group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-4 md:grid-cols-[2.5rem_auto_minmax(0,1fr)_auto] md:items-baseline md:px-4 md:py-5"
            >
              <span className="hidden font-mono text-[0.68rem] tabular-nums md:block" style={{ color: 'var(--color-text-secondary)' }}>
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="flex min-w-0 flex-col gap-1 md:contents">
                <span className="font-semibold transition-colors group-hover:text-(--color-accent) md:text-xl" style={{ color: 'var(--color-text)' }}>
                  {project.name}
                </span>
                <span className="text-sm leading-5 md:truncate md:text-lg md:leading-normal" style={{ color: 'var(--color-text-secondary)' }}>
                  {project.short}
                </span>
                <span className="mt-1 font-mono text-[0.62rem] uppercase tracking-[0.12em] md:mt-0 md:text-[0.66rem]" style={{ color: 'var(--color-text-secondary)' }}>
                  {project.eyebrow}
                </span>
              </span>
              <span
                className="project-thumb overflow-hidden md:hidden"
                aria-hidden="true"
                style={{ width: THUMB_WIDTH, height: (THUMB_WIDTH * PANEL.height) / PANEL.width, border: '1px solid var(--color-border)', borderRadius: 8 }}
              >
                <ProjectPreview project={project} width={THUMB_WIDTH} thumb />
              </span>
            </RouteLink>
          </li>
        ))}
      </ol>
    </HoverPreview>
  )
}

// Shared frame for the drawn panels: hairline title bar, content that fills the card's
// height, and a status bar pinned to the bottom (so the panel never looks half empty).
function PanelFrame({ title, status, label, children }) {
  return (
    <figure
      className="flex h-full min-h-[240px] flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--color-surface-elevated)',
        border: '1px solid var(--color-border)',
        borderRadius: 10,
      }}
      aria-label={label}
    >
      <div className="flex items-center gap-3 border-b px-4 py-3" style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--color-border)' }} />
          ))}
        </div>
        <figcaption className="text-[0.64rem] uppercase tracking-[0.16em]" style={{ color: 'var(--color-text-secondary)' }}>
          {title}
        </figcaption>
      </div>
      <div className="flex flex-1 flex-col p-4">{children}</div>
      {status && (
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-4 py-2.5 font-mono text-[0.62rem] uppercase tracking-[0.12em]"
          style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
        >
          {status.map((item, index) => (
            <span key={item} className="flex items-center gap-3">
              {index > 0 && <span aria-hidden="true" style={{ color: 'var(--color-border)' }}>│</span>}
              {item}
            </span>
          ))}
        </div>
      )}
    </figure>
  )
}

function TerminalSession({ session }) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-3 wrap-anywhere font-mono text-[0.72rem] leading-relaxed">
      {session.map(({ command, output, warn }, index) => (
        <motion.div
          key={command}
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.08 + index * 0.08, duration: 0.25, ease: EASE_OUT }}
        >
          <p style={{ color: 'var(--color-text)' }}>
            <span style={{ color: 'var(--color-accent)' }}>$ </span>
            {command}
          </p>
          <p className="pl-4" style={{ color: warn ? 'var(--color-accent)' : 'var(--color-text-secondary)' }}>
            {warn ? '! ' : '→ '}
            {output}
          </p>
        </motion.div>
      ))}
      <p aria-hidden="true" style={{ color: 'var(--color-accent)' }}>
        $ <span className="terminal-cursor">▍</span>
      </p>
    </div>
  )
}

// Paxos under a network partition: the majority side still forms a quorum and commits;
// the minority side can't. The phase row steps through one round on a loop (CSS, so
// reduced motion leaves it still).
function QuorumNode({ active }) {
  return (
    <span
      className="h-4 w-4 rounded-full"
      style={
        active
          ? { backgroundColor: 'var(--color-accent)' }
          : { border: '1px solid var(--color-text-secondary)', opacity: 0.55 }
      }
    />
  )
}

function QuorumDiagram({ nodes, quorum, phases }) {
  const minority = nodes - quorum

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="grid flex-1 grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
        <div>
          <div className="grid w-fit grid-flow-col gap-2" aria-hidden="true">
            {Array.from({ length: quorum }, (_, i) => <QuorumNode key={i} active />)}
          </div>
          <p className="mt-3 text-[0.72rem] font-medium" style={{ color: 'var(--color-text)' }}>
            Majority · {quorum} of {nodes}
          </p>
          <p className="text-[0.68rem]" style={{ color: 'var(--color-text-secondary)' }}>
            Forms a quorum and commits
          </p>
        </div>

        <div className="flex h-full min-h-[120px] flex-col items-center gap-1.5" aria-hidden="true">
          <span className="w-px flex-1" style={{ borderLeft: '1px dashed var(--color-text-secondary)', opacity: 0.6 }} />
          <span className="text-[0.55rem] uppercase tracking-[0.16em]" style={{ color: 'var(--color-text-secondary)', writingMode: 'vertical-rl' }}>
            Partition
          </span>
          <span className="w-px flex-1" style={{ borderLeft: '1px dashed var(--color-text-secondary)', opacity: 0.6 }} />
        </div>

        <div>
          <div className="grid w-fit grid-flow-col gap-2" aria-hidden="true">
            {Array.from({ length: minority }, (_, i) => <QuorumNode key={i} />)}
          </div>
          <p className="mt-3 text-[0.72rem] font-medium" style={{ color: 'var(--color-text)' }}>
            Minority · {minority} of {nodes}
          </p>
          <p className="text-[0.68rem]" style={{ color: 'var(--color-text-secondary)' }}>
            Isolated, can&apos;t reach quorum
          </p>
        </div>
      </div>

      <div>
      <p className="mb-2 font-mono text-[0.6rem] uppercase tracking-[0.14em]" style={{ color: 'var(--color-text-secondary)' }}>
        One Paxos round
      </p>
      <ol className="grid grid-cols-4 gap-1.5">
        {phases.map((phase, index) => (
          <li
            key={phase}
            className="phase-step rounded-md px-1 py-1.5 text-center font-mono text-[0.53rem] uppercase sm:text-[0.6rem] sm:tracking-[0.08em]"
            style={{ animationDelay: `${index}s` }}
          >
            {phase}
          </li>
        ))}
      </ol>
      </div>
    </div>
  )
}

// Problem → Build → Result as one story. Build can carry a few key decisions as bullets,
// so there is a single place for "what was built" and nothing to repeat elsewhere.
function CaseStudy({ steps }) {
  return (
    <ol className="relative">
      {steps.map((step, index) => (
        <motion.li
          key={step.label}
          className="relative grid gap-1 pb-5 pl-6 last:pb-0 md:grid-cols-[112px_minmax(0,1fr)] md:gap-6 md:pl-0"
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.05 + index * 0.07, duration: 0.3, ease: EASE_OUT }}
        >
          {index < steps.length - 1 && (
            <span
              className="absolute bottom-0 left-[3px] top-4 w-px md:left-[128px]"
              style={{ backgroundColor: 'var(--color-border)' }}
              aria-hidden="true"
            />
          )}
          <span
            className="absolute left-0 top-[0.4rem] h-[7px] w-[7px] rounded-full md:left-[125px]"
            style={{ backgroundColor: 'var(--color-accent)' }}
            aria-hidden="true"
          />
          <p
            className="pt-px font-mono text-[0.64rem] uppercase tracking-[0.16em] md:text-right"
            style={{ color: 'var(--color-accent)' }}
          >
            {step.label}
          </p>
          <div className="md:pl-6">
            <p className="max-w-[68ch] text-sm leading-6" style={{ color: 'var(--color-text)' }}>
              {step.text}
            </p>
            {step.points && (
              <ul className="mt-2 max-w-[68ch] space-y-1.5">
                {step.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-sm leading-6"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    <span aria-hidden="true" style={{ color: 'var(--color-accent)' }}>—</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </motion.li>
      ))}
    </ol>
  )
}

function SectionHeading({ icon: Icon, children }) {
  return (
    <div className="mb-4 flex items-start gap-2">
      <Icon size={16} strokeWidth={1.5} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
      <h3 className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
        {children}
      </h3>
    </div>
  )
}

// Links sit outside the card's toggle button (a link can't be nested in a button).
// The live demo, when there is one, is the filled primary action; source is secondary.
// The primary button stays opaque and darkens on hover: fading it would drop its text
// below 4.5:1 in light mode. Its transparent border lets the hover colour fill the edge.
function ProjectLink({ href, label, primary, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} (opens in a new tab)`}
      className={`inline-flex min-h-11 items-center gap-2 px-3.5 font-mono text-[0.68rem] font-medium uppercase tracking-[0.08em] hover:-translate-y-0.5 ${primary ? 'hover-accent-bg' : 'hover:opacity-85'}`}
      style={{
        color: primary ? 'var(--color-bg)' : 'var(--color-text)',
        backgroundColor: primary ? 'var(--color-accent)' : 'var(--color-surface-elevated)',
        border: `1px solid ${primary ? 'transparent' : 'var(--color-border)'}`,
        borderRadius: 9999,
        transition: 'translate 0.15s var(--ease-out), opacity 0.2s ease, background-color 0.2s ease',
      }}
    >
      {children}
    </a>
  )
}

// An auto-cycling visual needs a pause control (WCAG 2.2.2). It sits here rather than on
// the visual because the visual is inside the card's toggle button.
function AnimationToggle({ paused, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="inline-flex min-h-11 items-center gap-2 px-3.5 font-mono text-[0.68rem] font-medium uppercase tracking-[0.08em] hover:opacity-85"
      style={{
        color: 'var(--color-text-secondary)',
        backgroundColor: 'transparent',
        border: '1px solid var(--color-border)',
        borderRadius: 9999,
        transition: 'opacity 0.2s ease',
      }}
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
    <div className="project-actions flex flex-wrap items-center gap-2">
      {project.demo && (
        <ProjectLink href={project.demo} label={`${project.name} live demo`} primary>
          Live demo
          <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
        </ProjectLink>
      )}
      {project.repo && (
        <ProjectLink href={project.repo} label={`${project.name} source on GitHub`}>
          <GithubIcon size={14} strokeWidth={1.5} aria-hidden="true" />
          Source
        </ProjectLink>
      )}
      {/* For work whose source can't be linked (coursework): the public spec it was built to. */}
      {project.reference && (
        <ProjectLink href={project.reference.href} label={`${project.name}: ${project.reference.label}`}>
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

function ProjectGallery({ gallery }) {
  // Two up from sm, so the screenshots don't push the case study a screen down; each
  // opens at full size, where app text is readable.
  return (
    <div className="project-gallery mb-6 grid gap-4 sm:grid-cols-2">
      {gallery.map((image) => (
        <figure key={image.src}>
          <a
            href={image.src}
            target="_blank"
            rel="noopener noreferrer"
            className="group block overflow-hidden"
            style={{ border: '1px solid var(--color-border)', borderRadius: 10 }}
          >
            <img
              src={image.src}
              alt={image.alt}
              width={image.width}
              height={image.height}
              loading="lazy"
              decoding="async"
              className="h-auto w-full transition-transform duration-300 ease-(--ease-out) group-hover:scale-[1.02]"
            />
            <span className="sr-only"> (opens full size in a new tab)</span>
          </a>
          <figcaption className="mt-2 text-xs leading-5" style={{ color: 'var(--color-text-secondary)' }}>
            {image.caption}
            <span className="ml-2 uppercase tracking-[0.12em]" aria-hidden="true">· Click to enlarge</span>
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
      className={`preview-row group flex flex-col gap-1.5 p-4 ${align === 'end' ? 'items-end text-right sm:col-start-2' : 'items-start'}`}
      style={{ border: '1px solid var(--color-border)' }}
    >
      <span className="eyebrow inline-flex items-center gap-2" style={{ color: 'var(--color-text-secondary)' }}>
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
        className="eyebrow hover-accent inline-flex items-center gap-2"
        style={{ color: 'var(--color-text-secondary)' }}
      >
        <ArrowLeft size={14} aria-hidden="true" /> All projects
      </RouteLink>

      <header className="project-hero mt-8 grid grid-cols-1 gap-6 border-b pb-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]" style={{ borderColor: 'var(--color-border)' }}>
        <div className="project-summary">
          <div className="project-kind">
            <ProjectIcon slug={project.slug} />
            {project.eyebrow}
          </div>
          <h1 className="font-display">{project.name}</h1>
          <p>{project.description}</p>
          <div className="project-highlight">
            {project.highlight}
            {project.method && <small>{project.method}</small>}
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
          <SectionHeading icon={Layers}>Case study</SectionHeading>
          <CaseStudy steps={project.caseStudy} />
        </section>

        <section
          className="mt-6 rounded-lg p-4 sm:p-5"
          style={{
            backgroundColor: 'var(--color-surface-elevated)',
            border: '1px solid var(--color-border)',
          }}
        >
          <SectionHeading icon={GitBranch}>
            Architecture
            <span className="ml-2 font-normal" style={{ color: 'var(--color-text-secondary)' }}>
              Select a step or play the sequence
            </span>
          </SectionHeading>
          <ArchitectureFlow flow={project.architecture} name={project.name} />

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4" style={{ borderColor: 'var(--color-border)' }}>
            <h4 className="mr-1 font-mono text-[0.6rem] uppercase tracking-[0.14em]" style={{ color: 'var(--color-text-secondary)' }}>
              Stack
            </h4>
            {project.tech.map((t) => (
              <span
                key={t}
                className="rounded-full px-3 py-1.5 text-[0.72rem] font-medium"
                style={{
                  backgroundColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-secondary)',
                  border: '1px solid var(--color-border)',
                }}
              >
                {t}
              </span>
            ))}
          </div>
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
      <div className="mb-6 flex flex-col gap-4 border-b pb-8 md:mb-12 md:flex-row md:items-end md:justify-between" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <h1 className="display-heading page-title" style={{ color: 'var(--color-text)' }}>
            Projects
          </h1>
        </div>
        <p
          className="page-summary page-description max-w-[420px] text-base leading-6 md:text-right"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          I build tools for my development workflow and my fantasy football league. At UW, I also built a distributed key-value store.
        </p>
      </div>

      <ProjectIndex onNavigate={onNavigate} />
    </div>
  )
}
