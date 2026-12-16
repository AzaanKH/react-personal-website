import { flushSync } from 'react-dom'
import { motion, AnimatePresence } from 'motion/react'
import { Sun, Moon, Monitor } from 'lucide-react'
import { useSystemTheme } from '../hooks/useDarkMode'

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
function wipeTo(apply, changesLook) {
  const root = document.documentElement
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!changesLook || reduced || !document.startViewTransition) {
    apply()
    return
  }
  root.classList.add('theme-wiping')
  const transition = document.startViewTransition(() => flushSync(apply))
  transition.finished.finally(() => root.classList.remove('theme-wiping'))
}

export default function DarkModeToggle({ theme, setTheme }) {
  const system = useSystemTheme()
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
