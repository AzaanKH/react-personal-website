import { AppWindowMac, ChartNoAxesCombined, ListOrdered, Network, Terminal } from 'lucide-react'

const icons = {
  notchrouter: AppWindowMac,
  'devenv-mcp': Terminal,
  'draft-assistant': ListOrdered,
  'start-sit': ChartNoAxesCombined,
  paxos: Network,
}

export default function ProjectIcon({ slug, size = 18 }) {
  const Icon = icons[slug] ?? AppWindowMac
  return <Icon size={size} strokeWidth={1.8} aria-hidden="true" />
}
