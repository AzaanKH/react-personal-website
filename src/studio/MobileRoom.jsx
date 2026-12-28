import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeft } from 'lucide-react'
import ErrorBoundary from '../components/ErrorBoundary'
import HomeIntro from '../components/room/HomeIntro'
import RoomDirectory from '../components/room/RoomDirectory'
import RoomProject from '../components/room/RoomProject'
import { Collection } from './ClayCollection'
import { collectionHash, collectionLocation, collections } from './collections'
import SecretsHud from '../components/room/SecretsHud'
import RoomTour from '../components/room/RoomTour'
import { WALLS } from '../data/room'
import useGameDay from '../lib/gameDay'
import { browserMoved, goBack } from '../lib/history'
import AreaIcon from './AreaIcon'
import { StudioScene } from './Diorama'
import useRoomProject from './useRoomProject'
import useSeasonDrive from './useSeasonDrive'

const shortLabels = { football: 'Fantasy', shows: 'Shows', gaming: 'Setup' }

// One history entry per area. Changing the collection inside an area doesn't add
// steps to Safari's Back gesture. A shared link can return to the map in place.
export default function MobileRoom({ onOpen, onNavigate }) {
  const [location, setLocation] = useState(collectionLocation)
  // The browser animated the last move itself (lib/history.js), so the camera and the labels
  // shouldn't: Safari had already drawn the map, and the area flashed back over it.
  const [swiped, setSwiped] = useState(false)
  const [entered, setInside] = useState(false)
  // The area whose row the mouse is on, in a narrow window on a computer.
  const [pointing, setPointing] = useState(null)
  // The project being pointed at, in the list or in the room.
  const [lit, setLit] = useState(null)
  const opened = useRoomProject(location, setLocation)
  const { drive, football, onStill } = useSeasonDrive()
  const inside = entered && !opened.project
  const room = useRef(null)
  const tourButton = useRef(null)
  const game = useGameDay()
  const { view } = location
  const area = WALLS.find(item => item.id === view)
  const name = area?.name
  const groups = area ? collections[view] : []
  const group = groups.find(item => item.id === location.group) ?? groups[0]

  useEffect(() => {
    const follow = () => setLocation(collectionLocation())
    // It comes before hashchange, while Safari's picture of the page is still up.
    const { pathname } = window.location
    const moved = event => {
      if (window.location.pathname !== pathname) return
      const swiped = browserMoved(event)
      const show = () => {
        setSwiped(swiped)
        follow()
      }
      if (swiped) flushSync(show)
      else show()
    }
    window.addEventListener('popstate', moved)
    // The Home link (App.jsx): the whole room, from outside.
    const home = () => {
      setInside(false)
      setSwiped(false)
      document.getElementById('main')?.scrollTo?.(0, 0)
    }
    window.addEventListener('hashchange', follow)
    window.addEventListener('room-home', home)
    return () => {
      window.removeEventListener('popstate', moved)
      window.removeEventListener('hashchange', follow)
      window.removeEventListener('room-home', home)
    }
  }, [])

  useLayoutEffect(() => {
    // The parent removes the main header padding later in this layout pass.
    // Measuring the Room first scrolled the top shelf behind the sticky bar.
    const main = document.getElementById('main')
    if (main) main.scrollTop = 0
    if (!document.querySelector('dialog[open]')) room.current.querySelector('h1').focus({ preventScroll: true })
  }, [view])

  function openProject(next) {
    setSwiped(false)
    setLit(null)
    opened.open(next)
    // Its screen is above the list, which may have been scrolled.
    document.getElementById('main')?.scrollTo?.(0, 0)
  }
  function closeProject() {
    setSwiped(false)
    opened.close()
  }

  function select(id) {
    window.history.pushState({ ...window.history.state, fromRoomMap: true }, '', collectionHash(id))
    setLocation({ view: id })
    setSwiped(false)
    setPointing(null)
  }

  function back() {
    if (window.history.state?.fromRoomMap) {
      goBack()
      return
    }
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    setLocation({ view: 'home' })
    setSwiped(false)
  }

  function goInside(next) {
    setInside(next)
    setSwiped(false)
  }

  function browse(id) {
    window.history.replaceState(window.history.state, '', collectionHash(view, id))
    setLocation({ view, group: id, play: true })
    setSwiped(false)
    const collection = room.current.querySelector('.mobile-collection')
    const choices = collection.querySelector('.mobile-choices')
    // When the filters have stuck to the header, a new collection should start
    // just below them. Leave the camera in place when it's still on screen.
    if (collection.getBoundingClientRect().top < choices.getBoundingClientRect().top) {
      collection.scrollIntoView?.({ block: 'start' })
    }
    choices.querySelector(`[data-group="${id}"]`)?.focus({ preventScroll: true })
  }

  return (
    <div className="mobile-room page-shell" ref={room} onKeyDown={event => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
      if (event.defaultPrevented) return
      if (opened.project) closeProject()
      else if (area) back()
      else goInside(false)
    }}>
      <div className="mobile-room-bar">
        {area ? (
          <>
            <button type="button" className="mobile-back" onClick={opened.project ? closeProject : back}>
              <ArrowLeft size={18} aria-hidden="true" /> {opened.project && !opened.fromMap ? 'Projects' : 'Room'}
            </button>
            <h1 className="display-heading" tabIndex={-1}><AreaIcon id={view} />{area.short ?? name}</h1>
          </>
        ) : (
          <h1 className="display-heading" tabIndex={-1}>Azaan <em>Khalfe</em></h1>
        )}
        <div data-tour="secrets"><SecretsHud key={view} /></div>
      </div>
      {!area && <HomeIntro />}
      <div className="clay-overview" data-focus={view} data-project={opened.project ? '' : undefined} data-inside={inside || undefined} data-swiped={swiped || undefined}>
        <StudioScene phone onNavigate={onNavigate} inside={inside} setInside={goInside} toggleInside={() => goInside(!inside)} still={swiped}
          gameDay={game?.status === 'complete' ? undefined : game?.team}
          view={view} group={group?.id} browse={browse} onGo={select} onOpen={onOpen} pointing={pointing}
          lit={lit} setLit={setLit} openProject={opened.project} onOpenProject={opened.open && openProject} play={opened.play} drive={drive} onStill={() => { opened.onStill(); onStill() }} />
        {!area ? (
          <div className="mobile-destinations">
            <RoomTour phone triggerRef={tourButton} />
            <RoomDirectory phone select={select} setPointing={setPointing} lit={lit} setLit={setLit}
              onOpenProject={opened.open && openProject} onNavigate={onNavigate}
              tour={<button type="button" ref={tourButton} onClick={() => window.dispatchEvent(new Event('room-tour'))}>Quick tour</button>} />
          </div>
        ) : opened.project ? (
          <section className="mobile-collection" aria-label={opened.project.name}>
            <RoomProject project={opened.project} onOpen={opened.open && openProject} onNavigate={onNavigate} still={swiped} />
          </section>
        ) : (
          <section className="mobile-collection" aria-label={name}>
            {groups.length > 1 && (
              <div className="mobile-choices" role="group" aria-label={`Browse ${name}`}>
                {groups.map(item => (
                  <button type="button" key={item.id} data-group={item.id} aria-pressed={group === item}
                    aria-label={item.label} onClick={() => browse(item.id)}>{shortLabels[item.id] ?? item.label}</button>
                ))}
              </div>
            )}
            <ErrorBoundary compact key={group?.id}>
              <Collection phone wall={view} group={group?.id} expandMovies={location.expandMovies} onOpen={onOpen} onNavigate={onNavigate} football={football} lit={lit} setLit={setLit} onOpenProject={opened.open && openProject} />
            </ErrorBoundary>
          </section>
        )}
      </div>
    </div>
  )
}
