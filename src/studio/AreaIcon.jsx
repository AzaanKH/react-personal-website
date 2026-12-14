import { BookOpen, Monitor, Sun, Tv } from 'lucide-react'

const icons = { desk: Monitor, screen: Tv, shelf: BookOpen, window: Sun }

export default function AreaIcon({ id, size = 20 }) {
  const Icon = icons[id]
  return <Icon size={size} aria-hidden="true" />
}
