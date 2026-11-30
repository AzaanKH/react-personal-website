import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

const noSubscribe = () => () => {}

// Fixed overlays (the tour, the secret toast) render on <body>: the page wrapper has
// `will-change: transform`, which would pin "fixed" to the page instead of the screen.
// `.room-overlay` carries the room's colour tokens. The server renderer can't portal (and
// these render nothing there anyway), so it renders them in place.
export default function RoomOverlay({ children }) {
  const onClient = useSyncExternalStore(noSubscribe, () => true, () => false)
  const overlay = <div className="room-overlay">{children}</div>
  return onClient ? createPortal(overlay, document.body) : overlay
}
