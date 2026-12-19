import { flushSync } from 'react-dom'
import { motion, AnimatePresence } from 'motion/react'
import { Sun, Moon, Monitor } from 'lucide-react'
import { syncThemeColor, useSystemTheme } from '../hooks/useDarkMode'

const themeIcons = {
  system: Monitor,
  light: Sun,
  dark: Moon,
}

// The new theme comes down over the old one like a blind (after Daru Sim's site). A
// view transition snapshots the page, applies the theme synchronously inside the
// callback (flushSync also runs useDarkMode's effect, which sets the class), and
// reveals the live new page top-down. `theme-wiping` scopes the CSS in index.css to
// this transition and pauses colour transitions, which would otherwise fade the
// revealed part from the old colours. Reduced motion and browsers without view
// transitions switch instantly, as does a change that doesn't change what's shown.
// Safari tints its bottom toolbar from the live body background, outside the snapshot,
// and its status bar from the theme-color metas. So the root and body keep the old
// background (`--wipe-from`; #root carries the new one inside the wipe) and the metas
// change when it ends: both bars switch together at the end, not one before the wipe.
function wipeTo(apply, changesLook) {
  const root = document.documentElement
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!changesLook) {
    apply()
    return
  }
  if (reduced || !document.startViewTransition) {
    // Instant: no colour transitions while the theme flips, or text fades from the old
    // colour over the new background. Reading a style flushes it before the class goes.
    root.classList.add('theme-instant')
    flushSync(apply)
    getComputedStyle(document.body).color
    root.classList.remove('theme-instant')
    return
  }
  root.style.setProperty('--wipe-from', getComputedStyle(root).getPropertyValue('--color-bg').trim())
  root.classList.add('theme-wiping')
  const transition = document.startViewTransition(() => flushSync(apply))
  transition.finished.finally(() => {
    root.classList.remove('theme-wiping')
    root.style.removeProperty('--wipe-from')
    syncThemeColor()
  })
}

export default function DarkModeToggle({ theme, setTheme }) {
  const system = useSystemTheme()
  // The prerender can't read storage. The head script selects the matching
  // icon before this button is replaced by the interactive one.
  if (typeof window === 'undefined') {
    return (
      <button className="press theme-switch" aria-label="Theme" disabled>
        {Object.entries(themeIcons).map(([mode, Glyph]) => (
          <Glyph key={mode} data-theme-icon={mode} size={18} strokeWidth={1.5} />
        ))}
      </button>
    )
  }

  // Make the first click visibly change the theme. Keep all three modes reachable.
  const opposite = system === 'dark' ? 'light' : 'dark'
  const next = theme === 'system' ? opposite : theme === opposite ? system : 'system'
  const label = next === 'system' ? 'Switch to system theme' : 'Switch to ' + next + ' mode'

  const Icon = themeIcons[theme] || Monitor
  return (
    <button
      onClick={() => {
        const shown = (value) => (value === 'system' ? system : value)
        wipeTo(() => setTheme(next), shown(next) !== shown(theme))
      }}
      aria-label={label}
      title={`Theme · ${theme}`}
      className="press theme-switch"
    >
      {/* The outgoing and incoming icons share one grid cell and crossfade, so a click
          answers immediately instead of waiting out an exit. Blur blends the two shapes
          into one change rather than two icons swapping. */}
      <AnimatePresence initial={false}>
        <motion.div
          key={theme}
          className="[grid-area:1/1]"
          initial={{ opacity: 0, scale: 0.9, filter: 'blur(4px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 0.9, filter: 'blur(4px)' }}
          transition={{ type: 'spring', duration: 0.2, bounce: 0 }}
        >
          <Icon size={18} strokeWidth={1.5} />
        </motion.div>
      </AnimatePresence>
    </button>
  )
}
