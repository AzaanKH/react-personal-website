import { useEffect, useRef, useState } from 'react'
import { projects } from '../data/projects'
import { goBack } from '../lib/history'
import { collectionHash, collectionLocation } from './collections'

// The project open in the room (/#<slug>). Opening one from a list adds a history entry,
// so Back and iOS's edge swipe return to that list; going from one to the next replaces it.
// `fromRoomList` keeps the one that was opened: the TV's list has only the football projects.
// A link straight to a project has no list behind it, so closing goes to theirs.
//
// `location.play` says it was opened by a click, so its screen plays (the TV's season too). `open` is undefined
// without 3D: there is nothing to fly to, and the lists are plain links to the case studies.
export default function useRoomProject(location, setLocation) {
  const project = projects.find(({ slug }) => slug === location.project)
  const [flat, setFlat] = useState(() => typeof window !== 'undefined' && !window.WebGL2RenderingContext)
  const leaving = useRef(false)
  const last = useRef([])

  useEffect(() => {
    leaving.current = false
    // Focus returns to the row that opened it, if that's what is showing now. The visit's first
    // Back also makes PageTransition focus the page's heading, before or after this: the
    // mark tells it to use the row. An upright phone's map has no rows, and focuses its heading.
    const row = !project && last.current
      .map(slug => slug && document.querySelector(`[data-project="${slug}"]`)).find(element => element?.checkVisibility?.() ?? element)
    if (row) {
      row.dataset.pageFocus = 'first'
      row.focus()
    }
    last.current = project ? [project.slug, window.history.state?.fromRoomList] : []
  }, [project])

  // The Home link asks for the whole room, from its top (App.jsx), not for the row.
  useEffect(() => {
    const forget = () => { last.current = [] }
    window.addEventListener('room-home', forget)
    return () => window.removeEventListener('room-home', forget)
  }, [])

  function open(next) {
    const { state } = window.history
    if (project) window.history.replaceState(state, '', '#' + next.slug)
    else window.history.pushState({ ...state, fromRoomList: next.slug, fromRoomView: location.view }, '', '#' + next.slug)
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
    window.history.replaceState(window.history.state, '', collectionHash('desk'))
    setLocation(collectionLocation())
  }
  // Whether closing goes back to the whole room, rather than the projects' own list.
  const fromMap = Boolean(project && window.history.state?.fromRoomView === 'home')
  return { project, fromMap, play: Boolean(location.play), open: flat ? undefined : open, close, onStill: () => setFlat(true) }
}
