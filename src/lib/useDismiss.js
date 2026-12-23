import { useEffect, useRef } from 'react'

// Closes an open panel on a press or focus outside it. Returns the ref for the element that
// holds both the panel and its button.
export default function useDismiss(open, setOpen) {
  const holder = useRef(null)
  useEffect(() => {
    if (!open) return
    const dismiss = event => {
      if (!holder.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open, setOpen])
  return holder
}
