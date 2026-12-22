import { useEffect, useRef, useState } from 'react'
import sunset from './notch-sunset.svg'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import {
  Check,
  ClipboardList,
  FastForward,
  Gauge,
  Hand,
  Inbox,
  Music2,
  Pause,
  Power,
  Rewind,
  Sparkles,
  Timer,
  VolumeX,
} from 'lucide-react'

// A drawn re-creation of NotchRouter on a 14" MacBook Pro, not a screen recording. The
// stage is laid out in macOS points and scaled to the card. Sizes follow NotchGeometry:
// collapsed surfaces are exactly menu-bar height and only add "wings" beside the camera
// (+80 pt for music, +220 pt otherwise); the pointer grows a collapsed surface 6×2 pt for
// the 450 ms before the peek opens. Every surface also carries two concave "ears" where it
// flares into the menu bar (NotchSurfaceMetrics). Colours, motion and type follow
// NotchDesignSystem (the app's Alcove-inspired tokens): stone ink, macOS dark system tints,
// SF Rounded numerals, and content that empties before the outline moves, then refills.
const SURFACE_SPRING = { type: 'spring', duration: 0.42, bounce: 0.16 }
const HOVER_SPRING = { type: 'spring', duration: 0.2, bounce: 0 }
const CONTENT_EXIT = { duration: 0.12, ease: 'easeOut' }
const CONTENT_ENTRY = { ...SURFACE_SPRING, delay: 0.1 }
const STAGE_WIDTH = 560
const STAGE_HEIGHT = 220
const NOTCH = 180
const MENU_BAR = 34
const HOVER_GROWTH = { width: 6, height: 2 }
const COMPACT = { ear: 6, bottom: 10 }
const PEEK = { ear: 10, bottom: 18 }

// NotchInk: primary #f5f5f4; secondary is stone (#d6d3d1) at 85%.
const INK = '#f5f5f4'
const INK_SECONDARY = 'rgba(214, 211, 209, 0.85)'
// SwiftUI's .cyan, .orange, .green and .indigo in dark mode.
const CYAN = '#64d2ff'
const ORANGE = '#ff9f0a'
const GREEN = '#30d158'
const INDIGO = '#5e5ce6'
// The palette NotchRouter samples from the cover below (MusicArtworkPalette).
const MUSIC = '#f0a46b'
const MUSIC_AMBIENT = '#8a5a3a'
const ROUNDED = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif'

const COMPACT_BODY = NOTCH + 220
const MUSIC_BODY = NOTCH + 80
const grown = (body) => ({ body: body + HOVER_GROWTH.width, height: MENU_BAR + HOVER_GROWTH.height, spring: HOVER_SPRING, ms: 450 })

const STATES = [
  { key: 'idle', caption: 'At rest · just the notch', body: NOTCH, height: MENU_BAR, ...COMPACT },
  { key: 'running', caption: 'Claude Code hook · Working', body: COMPACT_BODY, height: MENU_BAR, ...COMPACT },
  { key: 'running-hover', content: 'running', caption: 'On hover · peek with shortcuts', ...COMPACT, ...grown(COMPACT_BODY) },
  { key: 'running-peek', caption: 'On hover · peek with shortcuts', body: Math.max(NOTCH + 208, 408), height: Math.max(MENU_BAR + 52, 90), ...PEEK, ms: 3000 },
  { key: 'approval', caption: 'Permission request · Needs review', body: COMPACT_BODY, height: MENU_BAR, ...COMPACT },
  { key: 'done', caption: 'Turn finished · Completed', body: COMPACT_BODY, height: MENU_BAR, ...COMPACT },
  { key: 'music', caption: 'Apple Music · the cover tints the notch', body: MUSIC_BODY, height: MENU_BAR, ...COMPACT, glow: true },
  { key: 'music-hover', content: 'music', caption: 'On hover · mini-player', ...COMPACT, glow: true, ...grown(MUSIC_BODY) },
  { key: 'music-peek', caption: 'On hover · mini-player', body: Math.max(NOTCH + 238, 438), height: Math.max(MENU_BAR + 126, 158), ...PEEK, glow: true, ms: 3400 },
  { key: 'focus', caption: 'Focus timer · keeps counting', body: COMPACT_BODY, height: MENU_BAR, ...COMPACT },
]
const DEFAULT_MS = 2600
const HELD = STATES.findIndex((state) => state.key === 'approval')
// `still` opens the peek on that request, so a still picture shows more than the menu bar.
const STILL = { ...STATES.find((state) => state.key === 'running-peek'), key: 'approval-peek', caption: STATES[HELD].caption }

// Content sits in the wings; the middle stays clear for the camera housing.
function Wings({ left, right, padding = 12 }) {
  return (
    <div className="flex items-center gap-2" style={{ height: MENU_BAR, paddingInline: padding }}>
      <div className="flex min-w-0 flex-1 items-center gap-[7px]">{left}</div>
      <div className="shrink-0" style={{ width: NOTCH - 20 }} />
      <div className="flex min-w-0 flex-1 items-center justify-end gap-[7px]">{right}</div>
    </div>
  )
}

// ActivityStatusGlyph's symbol effects: running work pulses once per update, a request
// for review bounces twice, and a finished turn bounces once after the surface settles.
const GLYPH_EFFECTS = {
  pulse: { animate: { opacity: [1, 0.35, 1] }, transition: { duration: 0.9, delay: 0.25, ease: 'easeInOut' } },
  attention: { animate: { scale: [1, 0.78, 1.18, 1] }, transition: { duration: 0.5, delay: 0.25, repeat: 1, repeatDelay: 0.1 } },
  complete: { animate: { scale: [1, 0.78, 1.18, 1] }, transition: { duration: 0.5, delay: 0.25 } },
}

function Glyph({ icon: Icon, tint, effect, active }) {
  const motionProps = active && GLYPH_EFFECTS[effect]
  return (
    <span
      className="flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full"
      style={{ backgroundColor: `${tint}2e`, boxShadow: `inset 0 0 0 0.5px ${tint}38`, color: tint }}
    >
      <motion.span className="flex" {...motionProps}>
        <Icon size={9} strokeWidth={2.5} />
      </motion.span>
    </span>
  )
}

// The "waveform" symbol with its iterative variable-colour effect.
function Waveform({ active, tint }) {
  return (
    <span className="flex h-[11px] items-center gap-[2px]">
      {[0.45, 0.8, 1, 0.65, 0.4].map((height, bar) => (
        <motion.span
          key={bar}
          className="w-[2px] rounded-full"
          style={{ height: `${height * 100}%`, backgroundColor: tint }}
          animate={{ opacity: active ? [0.35, 1, 0.35] : 1 }}
          transition={active ? { duration: 1.2, repeat: Infinity, delay: bar * 0.12, ease: 'easeInOut' } : { duration: 0.2 }}
        />
      ))}
    </span>
  )
}

function Artwork({ size, radius }) {
  return (
    <span
      className="block shrink-0"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: 'linear-gradient(160deg, #2b4a6b 0%, #c98a5a 55%, #3a2618 100%)',
      }}
    />
  )
}

// HoverSectionNavigation: every section but the current one, then Quit.
function SectionShortcuts({ sections }) {
  return (
    <div className="flex gap-1">
      {sections.map(({ label, icon: Icon }) => (
        <span
          key={label}
          className="flex h-8 flex-1 items-center justify-center gap-1 rounded-[7px] text-[10px] font-semibold"
          style={{ backgroundColor: 'rgba(255,255,255,0.08)', boxShadow: 'inset 0 0 0 0.5px rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.78)' }}
        >
          <Icon size={10} strokeWidth={2.25} />
          {label}
        </span>
      ))}
      <span
        className="flex h-8 w-8 items-center justify-center rounded-[7px]"
        style={{ backgroundColor: 'rgba(255,69,58,0.08)', boxShadow: 'inset 0 0 0 0.5px rgba(255,69,58,0.08)', color: 'rgba(255,69,58,0.78)' }}
      >
        <Power size={10} strokeWidth={2.5} />
      </span>
    </div>
  )
}

const ACTIVITY_SHORTCUTS = [
  { label: 'Focus', icon: Timer },
  { label: 'Files', icon: Inbox },
  { label: 'Music', icon: Music2 },
  { label: 'Clipboard', icon: ClipboardList },
  { label: 'System', icon: Gauge },
]
const MUSIC_SHORTCUTS = [
  { label: 'Activity', icon: Sparkles },
  { label: 'Focus', icon: Timer },
  { label: 'Files', icon: Inbox },
  { label: 'Clipboard', icon: ClipboardList },
  { label: 'System', icon: Gauge },
]

function ActivityRow({ icon, tint, label, title, effect, active }) {
  return (
    <Wings
      left={
        <>
          <Glyph icon={icon} tint={tint} effect={effect} active={active} />
          <span className="truncate text-[12px] font-semibold" style={{ color: INK }}>Claude Code</span>
        </>
      }
      right={
        <span className="flex min-w-0 flex-col items-end leading-tight">
          <span className="text-[10px] font-semibold" style={{ color: tint }}>{label}</span>
          {title && <span className="max-w-full truncate text-[10px]" style={{ color: INK_SECONDARY }}>{title}</span>}
        </span>
      }
    />
  )
}

// The focus glyph: a round-capped ring on a 30% track of its own tint (NotchProgressRing).
function FocusRing({ progress }) {
  const radius = 8.25
  const length = 2 * Math.PI * radius
  return (
    <span className="relative flex h-[19px] w-[19px] shrink-0 items-center justify-center" style={{ color: INDIGO }}>
      <svg viewBox="0 0 19 19" className="absolute inset-0 -rotate-90">
        <circle cx="9.5" cy="9.5" r={radius} fill="none" stroke={INDIGO} strokeOpacity="0.3" strokeWidth="2.5" />
        <circle cx="9.5" cy="9.5" r={radius} fill="none" stroke={INDIGO} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${length * progress} ${length}`} />
      </svg>
      <Timer size={7} strokeWidth={3} />
    </span>
  )
}

function NotchContent({ kind, active }) {
  switch (kind) {
    case 'idle':
      return null
    case 'running':
      return <ActivityRow icon={Sparkles} tint={CYAN} label="Working" effect="pulse" active={active} />
    case 'running-peek':
      return (
        <div className="space-y-[5px] pb-[7px]">
          <ActivityRow icon={Sparkles} tint={CYAN} label="Working" title="Review checkout changes" />
          <div className="px-3">
            <SectionShortcuts sections={ACTIVITY_SHORTCUTS} />
          </div>
        </div>
      )
    case 'approval-peek':
      return (
        <div className="space-y-[5px] pb-[7px]">
          <ActivityRow icon={Hand} tint={ORANGE} label="Needs review" title="Checkout changes" />
          <div className="px-3">
            <SectionShortcuts sections={ACTIVITY_SHORTCUTS} />
          </div>
        </div>
      )
    case 'approval':
      return <ActivityRow icon={Hand} tint={ORANGE} label="Needs review" effect="attention" active={active} />
    case 'done':
      return <ActivityRow icon={Check} tint={GREEN} label="Completed" effect="complete" active={active} />
    case 'music':
      return <Wings padding={9} left={<Artwork size={19} radius={5} />} right={<Waveform active={active} tint={MUSIC} />} />
    case 'music-peek':
      return (
        <div className="space-y-[5px] px-2.5 pb-[7px]">
          <Wings
            padding={0}
            left={
              <span className="flex items-center gap-1.5 text-[10px] font-semibold" style={{ color: INK }}>
                <Music2 size={10} strokeWidth={2.5} color={MUSIC} /> Music
              </span>
            }
            right={<Waveform active={active} tint={MUSIC} />}
          />
          <div className="flex items-center gap-[9px]">
            <span className="shrink-0" style={{ boxShadow: `0 0 8px ${MUSIC}73`, borderRadius: 8 }}>
              <Artwork size={34} radius={8} />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[12px] font-semibold" style={{ color: INK }}>Water</span>
              <span className="block truncate text-[10px]" style={{ color: INK_SECONDARY }}>Jordan Mitchell</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white"><Rewind size={11} fill="currentColor" /></span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black"><Pause size={12} fill="currentColor" /></span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white"><FastForward size={11} fill="currentColor" /></span>
            </span>
          </div>
          <div className="ml-auto flex max-w-[190px] items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10" style={{ color: INK_SECONDARY }}><VolumeX size={10} /></span>
            <span className="relative h-[3px] flex-1 rounded-full bg-white/20">
              <span className="absolute inset-y-0 left-0 w-[62%] rounded-full bg-white/60" />
              <span className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-white/80" style={{ left: 'calc(62% - 6px)' }} />
            </span>
          </div>
          <SectionShortcuts sections={MUSIC_SHORTCUTS} />
        </div>
      )
    case 'focus':
      return (
        <Wings
          left={
            <>
              <FocusRing progress={0.04} />
              <span className="text-[12px] font-semibold" style={{ color: INK }}>Focus</span>
            </>
          }
          right={<span className="text-[12px] font-bold tabular-nums" style={{ color: INDIGO, fontFamily: ROUNDED }}>24:59</span>}
        />
      )
    default:
      return null
  }
}

// The surface: a body with bottom corners plus two concave ears that flare into the
// menu bar, all animated together so the outline reads as part of the cutout.
function Surface({ state, active }) {
  const width = state.body + 2 * state.ear
  const spring = state.spring ?? SURFACE_SPRING
  const kind = state.content ?? state.key
  const ear = (side) => ({
    width: state.ear,
    height: state.ear,
    background: `radial-gradient(circle at ${side === 'left' ? '0' : '100%'} 100%, transparent ${state.ear - 0.5}px, #000 ${state.ear}px)`,
  })

  return (
    <motion.div
      className="relative"
      initial={false}
      animate={{ width, height: state.height }}
      transition={spring}
    >
      <motion.span className="absolute left-0 top-0" initial={false} animate={ear('left')} transition={spring} />
      <motion.span className="absolute right-0 top-0" initial={false} animate={ear('right')} transition={spring} />
      <motion.div
        className="absolute inset-y-0 overflow-hidden bg-black font-sans"
        initial={false}
        animate={{
          left: state.ear,
          right: state.ear,
          borderBottomLeftRadius: state.bottom,
          borderBottomRightRadius: state.bottom,
        }}
        transition={spring}
      >
        {/* MusicAmbientGlow: the cover's accent washes down from the top of the surface,
            which itself stays pure black so it meets the hardware cutout without a seam. */}
        <motion.span
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(170px circle at 50% 6%, ${MUSIC}42, transparent), linear-gradient(to bottom, ${MUSIC}4d, ${MUSIC_AMBIENT}33 45%, transparent 90%)`,
          }}
          initial={false}
          animate={{ opacity: state.glow ? 1 : 0 }}
          transition={{ duration: 0.4 }}
        />
        {/* NotchMorphTransition: the old content leaves first (0.12 s), and the new
            content blurs in on the surface spring once the outline is mostly in place.
            Content is laid out at its final width so it never reflows while the outline
            springs. Both copies are absolute, so the default (sync) mode keeps them
            centred; popLayout would re-pin the exiting copy and drop the centring margin. */}
        <AnimatePresence initial={false}>
          <motion.div
            key={kind}
            className="absolute left-1/2 top-0 origin-top"
            style={{ width: state.body, marginLeft: -state.body / 2 }}
            initial={{ opacity: 0, scale: 0.96, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', transition: CONTENT_ENTRY }}
            exit={{ opacity: 0, scale: 0.96, filter: 'blur(8px)', transition: CONTENT_EXIT }}
          >
            <NotchContent kind={kind} active={active} />
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}

// Cycles through the states while the card is on screen and not paused (the pause
// control lives outside the card's toggle button, in ProjectsPage). Reduced motion
// shows the "needs review" state, the one the app exists for, and holds it.
// `still` holds the frame that says what the app is for: an agent waiting for review.
export default function NotchDemo({ caption, paused, still }) {
  const ref = useRef(null)
  const inView = useInView(ref, { amount: 0.4 })
  const prefersReducedMotion = useReducedMotion()
  const [step, setStep] = useState(1)
  const [scale, setScale] = useState(0.8)
  const cycling = inView && !prefersReducedMotion && !paused && !still
  const state = still ? STILL : prefersReducedMotion ? STATES[HELD] : STATES[step]

  useEffect(() => {
    if (!cycling) return undefined
    const timer = setTimeout(() => setStep((step + 1) % STATES.length), state.ms ?? DEFAULT_MS)
    return () => clearTimeout(timer)
  }, [cycling, step, state.ms])

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / STAGE_WIDTH))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      role="img"
      aria-label="Animation of the NotchRouter panel on a MacBook notch: collapsed to menu-bar height while Claude Code works, growing under the pointer and opening into a taller peek, asking for review, and finishing, then Apple Music tinting the notch with its cover, the mini-player, and the focus timer."
      className="@container relative aspect-16/10 min-h-[190px] w-full min-w-0 overflow-hidden lg:aspect-auto lg:h-full"
      style={{
        background: `#1b2440 url("${sunset}") center / cover`,
        border: '1px solid var(--color-border)',
        borderRadius: 10,
      }}
    >
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-0"
        style={{
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          transform: `translateX(-50%) scale(${scale})`,
          transformOrigin: 'top center',
        }}
      >
        <div
          className="absolute inset-x-0 top-0 flex items-center justify-between bg-black/45 px-4 text-[13px] text-white/80"
          style={{ height: MENU_BAR }}
        >
          <span className="font-semibold text-white">Finder</span>
          <span className="tabular-nums">Mon 9:41</span>
        </div>
        <div className="absolute inset-x-0 top-0 flex justify-center">
          <Surface state={state} active={cycling} />
        </div>
      </div>

      <div
        className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 px-4 py-3"
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.68), transparent)', color: '#fff' }}
      >
        {/* The state caption changes every few seconds: it fills the space beside the label
            and truncates there, so the label never wraps and the bar keeps its height. */}
        <p className="hidden @min-[420px]:block shrink-0 whitespace-nowrap text-xs uppercase tracking-[0.16em]">{caption}</p>
        <p aria-hidden="true" className="min-w-0 flex-1 truncate text-center @min-[420px]:text-right font-mono text-[0.68rem] text-white/80">{state.caption}</p>
      </div>
    </div>
  )
}
