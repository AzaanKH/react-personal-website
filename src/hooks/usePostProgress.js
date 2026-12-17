import { useEffect, useState } from 'react'

const START = { progress: 0, active: null }

// How far the reader is through a post, and which section they're in, for the reading
// rail (components/blog/PostRail.jsx). <main id="main"> is the page's scroller, not the
// window, and its top padding is the header's height, so the reading area starts below it.
//
// `bodyRef` is the element around the post body. It's measured again whenever it changes
// size, which covers the body's chunk arriving after the header and images loading.
export function usePostProgress(bodyRef, headings) {
  const [state, setState] = useState(START)

  useEffect(() => {
    const scroller = document.getElementById('main')
    const body = bodyRef.current
    if (!scroller || !body) return undefined

    let frame = 0
    let headerHeight = 0
    const readHeader = () => {
      headerHeight = parseFloat(getComputedStyle(scroller).paddingTop) || 0
    }

    const measure = () => {
      frame = 0
      const view = scroller.getBoundingClientRect()
      const top = view.top + headerHeight
      const visible = view.bottom - top
      const rect = body.getBoundingClientRect()

      // 0 while the body's first line is at the header; 1 once its last line is in view.
      const span = rect.height - visible
      let progress = 0
      if (rect.height > 0) progress = span > 0 ? (top - rect.top) / span : rect.bottom <= view.bottom ? 1 : 0
      progress = Math.round(Math.min(1, Math.max(0, progress)) * 1000) / 1000

      // The section being read is the last heading above a line a third of the way down.
      // Short closing sections never reach that line, so the end of the post selects the last.
      const line = top + visible / 3
      let active = null
      for (const { id } of headings) {
        const element = document.getElementById(id)
        if (!element) continue
        if (element.getBoundingClientRect().top > line) break
        active = id
      }
      if (progress === 1 && headings.length) active = headings[headings.length - 1].id

      setState((previous) =>
        previous.progress === progress && previous.active === active ? previous : { progress, active },
      )
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    const onResize = () => {
      readHeader()
      schedule()
    }

    readHeader()
    schedule()
    scroller.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', onResize)
    const observer = new ResizeObserver(schedule)
    observer.observe(body)
    return () => {
      cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', onResize)
      observer.disconnect()
    }
  }, [bodyRef, headings])

  return state
}
