import { useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useIsPresent, useReducedMotion } from 'motion/react'
import { usePageEntered } from '../lib/pageEntered'
import { StudioContext } from './context'
import { canReuseRoom, dropRoom, keepRoom, takeRoom, withdrawRoom } from './keptRoom'
import loadCamera from './loadCamera'

// The 3D room on a page: builds it, or takes the one kept from an earlier page
// (keptRoom.js), and hands it on when the page leaves. Home (HomeRoom.jsx) and the Room
// (Diorama.jsx) each lay their own controls over it.
//
// `label` describes the canvas, and `focusable` lets the keyboard reach it. `brief` stops a
// moving style within five seconds (WCAG 2.2.2), for a page without the switch in LookMenu.jsx.
// Returns `host`, for the empty element that holds the canvas; `engine` and `canvas` refs;
// `status`: 'loading', 'ready', or 'static' where WebGL is missing or was lost; and
// `reused`: whether it was ready from the first frame.
export default function useStudioRoom({ webgl, season, onBuild, dark, sky, festive, startView, onStill, label, focusable, brief }) {
  const { look, moving } = useContext(StudioContext)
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
    return { engine: mountRoom(element, season, [dark, sky, festive], startView, look), canvas: element, season }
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
      Promise.all([loadCamera(), painted]).then(([{ mountRoom }]) => {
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
  useEffect(() => {
    if (ready) engine.current?.look?.(look)
  }, [ready, look])
  useEffect(() => {
    if (!ready) return
    engine.current?.animate?.(moving)
    if (!moving || !brief) return
    const timer = setTimeout(() => engine.current?.animate?.(false), 4000)
    return () => clearTimeout(timer)
  }, [ready, look, moving, brief])

  return { host, engine, canvas, status, reused }
}

// Each surface (Home, the Room's map) shows the peek once per page load, and
// not at all after the visitor has turned a room themselves.
const peeked = new Set()
const reloaded = () => performance.getEntriesByType?.('navigation')[0]?.type === 'reload'

// Once the overview is mostly on screen, swing the room so it reads as something to
// turn, not a picture. Returns `peeking`, true while it swings; `due`, true from the
// first render until it has swung or won't; and `skip`, for when the visitor turns the
// room first.
export function usePeek(surface, active, { engine, canvas }) {
  const entered = usePageEntered()
  const reducedMotion = useReducedMotion()
  const [peeking, setPeeking] = useState(false)
  const [due, setDue] = useState(() => typeof window !== 'undefined' && !peeked.has(surface)
    && !reducedMotion && Boolean(entered || !reloaded()))
  function skip() {
    peeked.add(surface)
    setDue(false)
  }
  useEffect(() => {
    if (!active || peeked.has(surface) || !engine.current?.peek) return
    // The navigation entry stays 'reload' on later client-side visits. Only
    // skip the hint for the surface that was actually refreshed.
    if (!entered && reloaded()) {
      peeked.add(surface)
      return
    }
    let timer
    const watcher = new IntersectionObserver(([entry]) => {
      clearTimeout(timer)
      // Too little of it is on screen to swing yet, so nothing should wait for that.
      // Browsers differ on isIntersecting below the threshold, so it's the ratio that counts.
      if (entry.intersectionRatio < .6) return setDue(false)
      timer = setTimeout(() => {
        if (peeked.has(surface)) return
        peeked.add(surface)
        watcher.disconnect()
        setPeeking(true)
        engine.current?.peek().then(() => {
          setPeeking(false)
          setDue(false)
        })
      }, 500)
    }, { threshold: .6 })
    watcher.observe(canvas.current)
    return () => {
      clearTimeout(timer)
      watcher.disconnect()
    }
  }, [active, surface, entered, engine, canvas])
  return { peeking, due, skip }
}

// The labels over the canvas are buttons, so a drag that begins on one would do nothing.
// Once a press moves it's a drag: the pointer goes to the canvas, so the room turns and
// letting go doesn't click the label. Spread the result on each button. `onStart` and
// `onEnd` run around each drag. A press that `leave` accepts never becomes one.
export function useDragThrough(engine, onStart, onEnd, leave) {
  const pressed = useRef(null)
  const release = event => {
    if (event.pointerId === pressed.current?.pointerId) pressed.current = null
  }
  return {
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0) return
      // On the still picture nothing turns, and a press that slides off isn't a click.
      if (!engine.current || leave?.(event)) return
      pressed.current = event
      // A quick drag leaves the label before its first move.
      event.currentTarget.setPointerCapture?.(event.pointerId)
    },
    onPointerMove(event) {
      const down = pressed.current
      if (!down || event.pointerId !== down.pointerId) return
      const across = Math.abs(event.clientX - down.clientX)
      const along = Math.abs(event.clientY - down.clientY)
      if (Math.hypot(across, along) < 6) return
      pressed.current = null
      // A finger moving up or down scrolls the page (touch-action: pan-y).
      if (event.pointerType !== 'mouse' && along > across) return
      // Refused, or the engine has gone.
      if (!engine.current?.start(down)) return
      onStart()
      engine.current.drag(event)
      // The canvas usually gets the end of the drag. But Safari can cancel the touch to
      // scroll before the canvas has it, and then only the label hears, so listen for both.
      const finish = ({ pointerId }) => {
        if (pointerId !== down.pointerId) return
        window.removeEventListener('pointerup', finish)
        window.removeEventListener('pointercancel', finish)
        engine.current?.end()
        onEnd?.()
      }
      window.addEventListener('pointerup', finish)
      window.addEventListener('pointercancel', finish)
    },
    onPointerUp: release,
    onPointerCancel: release,
  }
}
