import { BookOpen, Monitor, NotebookPen, Sun, Tv } from 'lucide-react'

const icons = { desk: Monitor, screen: Tv, shelf: BookOpen, window: Sun, blog: NotebookPen }

export default function AreaIcon({ id, size = 20 }) {
  const Icon = icons[id]
  return <Icon size={size} aria-hidden="true" />
}
