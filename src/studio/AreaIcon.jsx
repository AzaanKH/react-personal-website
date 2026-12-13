import { BookOpen, Gamepad2, Monitor, Sun } from 'lucide-react'

const icons = { desk: Monitor, screen: Gamepad2, shelf: BookOpen, window: Sun }

export default function AreaIcon({ id, size = 20 }) {
  const Icon = icons[id]
  return <Icon size={size} aria-hidden="true" />
}
