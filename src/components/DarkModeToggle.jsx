import { motion, AnimatePresence } from 'motion/react'
import { Sun, Moon, Monitor } from 'lucide-react'
import { useSystemTheme } from '../hooks/useDarkMode'

const themeIcons = {
  system: Monitor,
  light: Sun,
  dark: Moon,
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
      onClick={() => setTheme(next)}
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
