import { useEffect, useRef, useState } from 'react'
import { projects } from '../data/projects'
import { goBack } from '../lib/history'
import { collectionHash, collectionLocation } from './collections'

// The project open in the Room (/room#<slug>). Opening one from a list adds a history entry,
// so Back and iOS's edge swipe return to that list; going from one to the next replaces it.
// A link straight to a project has no list behind it, so closing goes to the desk's.
//
// `location.play` says it was opened by a click, so its screen plays. `open` is undefined
// without 3D: there is nothing to fly to, and the lists are plain links to the case studies.
export default function useRoomProject(location, setLocation) {
  const project = projects.find(({ slug }) => slug === location.project)
  const [flat, setFlat] = useState(() => typeof window !== 'undefined' && !window.WebGL2RenderingContext)
  const leaving = useRef(false)
  const last = useRef(null)

  useEffect(() => {
    leaving.current = false
    // Focus returns to the row that opened it, if that's what is showing now. The visit's first
    // Back also makes PageTransition focus the page's heading, before or after this: the
    // mark tells it to use the row.
    const row = !project && last.current && document.querySelector(`[data-project="${last.current}"]`)
    if (row) {
      row.dataset.pageFocus = 'first'
      row.focus()
    }
    last.current = project?.slug ?? null
  }, [project])

  function open(next) {
    const { state } = window.history
    if (project) window.history.replaceState(state, '', '#' + next.slug)
    else window.history.pushState({ ...state, fromRoomList: true }, '', '#' + next.slug)
    setLocation({ ...collectionLocation(), play: true })
  }
  // Once per press: a second Back would leave the page.
  function close() {
    if (leaving.current) return
    if (window.history.state?.fromRoomList) {
      leaving.current = true
      goBack()
      return
    }
    window.history.replaceState(window.history.state, '', collectionHash('desk', 'projects'))
    setLocation(collectionLocation())
  }
  return { project, play: Boolean(location.play), open: flat ? undefined : open, close, onStill: () => setFlat(true) }
}
