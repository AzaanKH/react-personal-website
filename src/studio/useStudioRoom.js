import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useIsPresent } from 'motion/react'
import { usePageEntered } from '../lib/pageEntered'
import { canReuseRoom, dropRoom, keepRoom, takeRoom, withdrawRoom } from './keptRoom'

// The 3D room on a page: builds it, or takes the one kept from an earlier page
// (keptRoom.js), and hands it on when the page leaves. Home (HomeRoom.jsx) and the Room
// (Diorama.jsx) each lay their own controls over it.
//
// `label` describes the canvas, and `focusable` lets the keyboard reach it.
// Returns `host`, for the empty element that holds the canvas; `engine` and `canvas` refs;
// `status`: 'loading', 'ready', or 'static' where WebGL is missing or was lost; and
// `reused`: whether it was ready from the first frame.
export default function useStudioRoom({ webgl, season, onBuild, dark, sky, festive, startView, onStill, label, focusable }) {
  const host = useRef()
  const canvas = useRef()
  const engine = useRef()
  // A room kept from an earlier page, or offered by the page now leaving, is ready
  // on the first frame.
  const [reused] = useState(() => webgl && canReuseRoom(season))
  const [status, setStatus] = useState(reused ? 'ready' : webgl ? 'loading' : 'static')
  const ready = status === 'ready'
  const entered = usePageEntered()
  const present = useIsPresent()
  // This page's room: { engine, canvas, season }, once built or taken.
  const room = useRef(null)
  const keptHere = useEffectEvent(() => reused ? takeRoom(season) : null)
  const startRoom = useEffectEvent((mountRoom, element) => {
    onBuild?.(season)
    return { engine: mountRoom(element, season, [dark, sky, festive], startView), canvas: element, season }
  })
  const resumeRoom = useEffectEvent(engine => {
    engine.reset?.(startView)
    engine.attach?.()
  })
  const showStill = useEffectEvent(() => {
    onBuild?.(season)
    setStatus('static')
    onStill?.()
  })

  // The canvas isn't React's: it moves with its engine from page to page, so it's
  // placed in an empty host here, before the first paint.
  useLayoutEffect(() => {
    let cancelled = false
    let mine = keptHere()
    // A kept room this page can't use would only hold on to a WebGL context.
    if (!mine) dropRoom()
    const element = mine?.canvas ?? document.createElement('canvas')
    host.current.append(element)
    canvas.current = element
    const offline = () => {
      room.current = null
      if (mine) withdrawRoom(mine.engine)
      showStill()
    }
    element.addEventListener('webglcontextlost', offline)
    if (mine) {
      room.current = mine
      engine.current = mine.engine
      resumeRoom(mine.engine)
    } else if (webgl) {
      // The room this page rendered for went elsewhere: build one after all.
      if (reused) queueMicrotask(() => { if (!cancelled) setStatus('loading') })
      // On a direct visit or with reduced motion there is no page entrance.
      // Give the browser one paint to start the lamp timer before synchronous
      // WebGL setup can block it. Fetch the renderer and weather in parallel.
      const painted = entered ?? new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)))
      Promise.all([import('./camera'), painted]).then(([{ mountRoom }]) => {
        if (cancelled) return
        if (!element.getContext('webgl2', { antialias: true, alpha: true })) return offline()
        mine = room.current = startRoom(mountRoom, element)
        engine.current = mine.engine
        // WebGL setup can run past the lamp delay. Reveal the drawn canvas
        // before WebKit paints an extra frame of the loading state.
        flushSync(() => setStatus('ready'))
      }).catch(error => {
        if (cancelled) return
        console.warn('Using the still room view', error)
        offline()
      })
    }
    return () => {
      cancelled = true
      element.removeEventListener('webglcontextlost', offline)
      engine.current = null
      canvas.current = null
      if (room.current) {
        room.current.engine.detach?.()
        keepRoom(room.current)
      } else mine?.engine.dispose()
      room.current = null
      element.remove()
    }
  }, [entered, reused, webgl])
  // The next page renders as this one's exit ends, before this unmounts. Offer the
  // room while it fades out, so that page knows it can show it from its first frame.
  useLayoutEffect(() => {
    if (!room.current) return
    if (present) withdrawRoom(room.current.engine) // the exit was called off
    else keepRoom(room.current)
  }, [present])
  useLayoutEffect(() => {
    const element = canvas.current
    element.className = ready ? 'loaded' : ''
    element.setAttribute('role', 'img')
    element.setAttribute('aria-label', label)
    if (focusable && ready) element.tabIndex = 0
    else element.removeAttribute('tabindex')
  }, [ready, label, focusable])
  useEffect(() => {
    if (ready) engine.current?.light(dark, sky, festive)
  }, [dark, ready, sky, festive])

  return { host, engine, canvas, status, reused }
}

// Each surface (Home, the Room's map) shows the peek once per page load, and
// not at all after the visitor has turned a room themselves.
const peeked = new Set()
export const skipPeek = surface => peeked.add(surface)

// Once the overview is mostly on screen, swing the room so it reads as something to
// turn, not a picture. True while it swings.
export function usePeek(surface, active, { engine, canvas }) {
  const entered = usePageEntered()
  const [peeking, setPeeking] = useState(false)
  useEffect(() => {
    if (!active || peeked.has(surface) || !engine.current?.peek) return
    // The navigation entry stays 'reload' on later client-side visits. Only
    // skip the hint for the surface that was actually refreshed.
    if (!entered && performance.getEntriesByType?.('navigation')[0]?.type === 'reload') {
      peeked.add(surface)
      return
    }
    let timer
    const watcher = new IntersectionObserver(([entry]) => {
      clearTimeout(timer)
      if (!entry.isIntersecting) return
      timer = setTimeout(() => {
        if (peeked.has(surface)) return
        peeked.add(surface)
        watcher.disconnect()
        setPeeking(true)
        engine.current?.peek().then(() => setPeeking(false))
      }, 500)
    }, { threshold: .6 })
    watcher.observe(canvas.current)
    return () => {
      clearTimeout(timer)
      watcher.disconnect()
    }
  }, [active, surface, entered, engine, canvas])
  return peeking
}
