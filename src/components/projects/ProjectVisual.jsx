import { motion } from 'motion/react'
import { EASE_OUT } from '../../lib/motion'
import NotchDemo from './NotchDemo'

// The picture beside a project's summary: a screenshot, or a drawn panel or demo.
export function ProofVisual({ screenshot, name, paused, still }) {
  if (screenshot.type === 'notch') return <NotchDemo caption={screenshot.caption} paused={paused} still={still} />

  if (screenshot.type === 'image') {
    return (
      // The caption has its own bar under the picture: laid over it, it ran into the
      // screenshot's text. The picture is always a 16:10 box, the shape of the app screenshots:
      // stretched to the height of the text beside it, it cut off their edges.
      <figure
        className="project-shot self-start overflow-hidden"
        style={{ backgroundColor: 'var(--color-surface-elevated)', border: '1px solid var(--color-border)', borderRadius: 10 }}
      >
        <div
          className="relative aspect-16/10"
          style={{ backgroundColor: screenshot.background }}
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
        </div>
        <figcaption
          className="border-t px-4 py-2.5 font-mono text-[0.62rem] uppercase tracking-[0.12em]"
          style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
        >
          {screenshot.caption ?? 'Screenshot'}
        </figcaption>
      </figure>
    )
  }

  return (
    <PanelFrame title={screenshot.title} status={screenshot.status} label={`${name}: ${screenshot.title}`}>
      {screenshot.type === 'quorum' ? <QuorumDiagram {...screenshot} /> : <TerminalSession session={screenshot.session} still={still} />}
    </PanelFrame>
  )
}

// A project's picture at a fixed width: the screenshot at its own shape (portrait ones
// narrower), or the drawn panel laid out at 480px and scaled down. The hover card on
// /projects uses it from md up.
const PREVIEW_WIDTH = 280
const PANEL = { width: 480, height: 300 }

export function ProjectPreview({ project }) {
  const shot = project.screenshot
  if (shot.type === 'image') {
    const width = shot.height > shot.width ? 190 : PREVIEW_WIDTH
    return (
      <img
        src={shot.src}
        alt=""
        width={width}
        height={Math.round((width * shot.height) / shot.width)}
        className="object-contain"
        style={{ backgroundColor: shot.background ?? 'var(--color-surface)' }}
      />
    )
  }
  const scale = PREVIEW_WIDTH / PANEL.width
  return (
    <div style={{ width: PREVIEW_WIDTH, height: PANEL.height * scale }}>
      <div style={{ ...PANEL, scale: String(scale), transformOrigin: '0 0' }}>
        <ProofVisual screenshot={shot} name={project.name} />
      </div>
    </div>
  )
}

// A featured project's large picture on Home: the top of the screenshot, or the drawn demo
// held still. Decorative, since the link around it names the project.
export function ProjectPicture({ project }) {
  const shot = project.screenshot
  return (
    <span className="project-picture" aria-hidden="true">
      {shot.type === 'image' ? (
        <img src={shot.src} alt="" width={shot.width} height={shot.height} decoding="async"
          style={{ objectPosition: shot.position ?? 'top', backgroundColor: shot.background }} />
      ) : (
        <ProofVisual screenshot={shot} name={project.name} still />
      )}
    </span>
  )
}

// The small still in a /projects row, where there's no mouse for the hover card.
// `.project-thumb` in studio.css sizes it through --thumb, its width in pixels.
export function ProjectThumb({ project, className = '' }) {
  const shot = project.screenshot
  return (
    <span className={`project-thumb ${className}`} aria-hidden="true">
      {shot.type === 'image' ? (
        <img src={shot.src} alt="" width={PANEL.width} height={PANEL.height}
          loading="lazy" decoding="async" className="h-full w-full object-cover"
          style={{ objectPosition: shot.position ?? 'top', backgroundColor: shot.background ?? 'var(--color-surface)' }} />
      ) : (
        // It holds still: several cycling panels in a list would be noise.
        <span className="block" style={{ ...PANEL, scale: `calc(var(--thumb) / ${PANEL.width})`, transformOrigin: '0 0' }}>
          <ProofVisual screenshot={shot} name={project.name} still />
        </span>
      )}
    </span>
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

function TerminalSession({ session, still }) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-3 wrap-anywhere font-mono text-[0.72rem] leading-relaxed">
      {session.map(({ command, output, warn }, index) => (
        <motion.div
          key={command}
          initial={still ? false : { opacity: 0, x: -6 }}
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
