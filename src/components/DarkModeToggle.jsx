import { motion, AnimatePresence } from 'motion/react'
import { Sun, Moon, Monitor } from 'lucide-react'

const themeOrder = ['system', 'light', 'dark']
const themeIcons = {
  system: Monitor,
  light: Sun,
  dark: Moon,
}
const themeLabels = {
  system: 'Switch to light mode',
  light: 'Switch to dark mode',
  dark: 'Switch to system theme',
}

export default function DarkModeToggle({ theme, setTheme }) {
  const cycle = () => {
    const idx = themeOrder.indexOf(theme)
    const next = themeOrder[(idx + 1) % themeOrder.length]
    setTheme(next)
  }

  const Icon = themeIcons[theme] || Monitor
  return (
    <button
      onClick={cycle}
      aria-label={themeLabels[theme] || 'Toggle theme'}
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
