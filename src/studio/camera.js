import * as T from 'three'
import { frame as bounds, objectPositions, overviewZoom, views, insideViews } from './framing'
import { titles, keepsakes } from './shelfLayout'
import { dressShelf, disposeMeshes } from './shelfArt'
import { buildRoom } from './model'
import { createPace, createStamina } from './pace'
import { resist, unresist } from './softStop'
import { placeLabels } from './labels'
import { createLooks } from './lookRenderer'
import { openFacts } from '../data/projects'

// Both cameras project the same object positions onto the HTML controls.
export function mountRoom(canvas, season, light, initialView = 'home', look = 'clay') {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const room = buildRoom(season)
  const { left, back, enclosure, shelf, lift, isolate, screens, openMac, lid, showSeason, notebook, stir } = room
  const looks = createLooks(renderer, room, season)
  // Turning the camera moves no shadow, so the shadow map is drawn again only when something
  // that casts one has moved, come or gone.
  renderer.shadowMap.autoUpdate = false
  let cast
  function castShadows() {
    let now = 7
    room.scene.updateMatrixWorld()
    room.scene.traverseVisible(({ castShadow, id, matrixWorld }) => {
      if (!castShadow) return
      now = Math.imul(now, 31) + id | 0
      for (const value of matrixWorld.elements) now = Math.imul(now, 31) + Math.round(value * 4096) | 0
    })
    if (now !== cast) renderer.shadowMap.needsUpdate = true
    cast = now
  }
  const ortho = new T.OrthographicCamera(-bounds.width/2, bounds.width/2, bounds.height/2, -bounds.height/2, .1, 60)
  const perspective = new T.PerspectiveCamera()
  const eye = new T.Vector3()
  const direction = new T.Vector3()
  const shelfArt = dressShelf(shelf, () => {
    looks.dress()
    soon()
  })
  const points = objectPositions()
  const sizes = new Map(titles.map(entry => [entry.item.id, entry]))
  for (const entry of keepsakes) sizes.set(entry.id, entry)
  // The HTML controls laid over the canvas. Each page that shows the room has its own,
  // so they're found again whenever the canvas is attached to a page.
  let pins = []
  function bindPins() {
    const root = canvas.closest('.model-view') ?? canvas.parentElement
    pins = [...root.querySelectorAll('[data-wall]')].map(element => ({
      element,
      bank: element.dataset.bank,
      size: sizes.get(element.dataset.wall),
      label: element.classList.contains('area-pin'),
      // What the label opens into, which is wider.
      open: element.querySelector('.scene-label:not([data-small])'),
      point: new T.Vector3(...points[element.dataset.wall]),
      onLeft: sizes.has(element.dataset.wall) || ['window', 'shelf', 'books', 'favorites'].includes(element.dataset.wall),
    }))
  }
  const projected = new T.Vector3()
  // The camera that drew last, and what tells which project's screen it has under the pointer.
  let lens
  const ray = new T.Raycaster()
  const spot = new T.Vector2()
  const targets = [...screens.faces(), lid]
  function screenAt({ clientX, clientY }) {
    if (!lens || !back.visible || !lid.parent.visible) return null
    const rect = canvas.getBoundingClientRect()
    spot.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2)
    ray.setFromCamera(spot, lens)
    const [hit] = ray.intersectObjects(targets)
    return hit ? hit.object.name || hit.object.parent.name : null
  }
  const defaultView = { ...views.home, overview: 1, inside: 0, yaw: 0, tilt: 0 }
  // A direct link or reload opens on the requested wall from the first frame.
  // In-app navigation can still move in from the overview.
  const current = {}
  const target = {}
  function pose(view) {
    Object.assign(current, defaultView, views[view], { overview: view === 'home' ? 1 : 0 })
    Object.assign(target, current)
    isolate(view, false)
  }
  pose(initialView)
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  const computer = window.matchMedia('(min-width: 1000px)')
  let frame
  // Whether a page is showing the room, whether it's on screen, and the frames drawn at rest.
  let attached = false
  let shown = false
  let idleFrame = 0
  let idleLast = 0
  let watcher
  const stamina = createStamina(resting => watcher?.(resting))
  // Whether move() is drawing.
  let flying = false
  // Whether it's on its way to another view, and what to do once there.
  let arriving = false
  let onArrival
  let onLanding // arrive() below
  const pace = createPace(16)
  let drag
  // How far the head turns and tilts inside the room, and how much further a drag can pull it
  // before it eases back. Turning right lowers the yaw.
  let yawRange = [-insideViews.home.right, insideViews.home.left]
  let tiltRange = [-.52, .52]
  const YAW_GIVE = .3
  const TILT_GIVE = .15
  let highlighted = null
  let width, height
  // How much of the canvas's bottom the page's buttons lie over (an upright phone's map).
  let covered = 0
  // A one-off swing added on top of the camera's angle (see peek).
  let sway = 0
  let peekFrame = 0
  let settlePeek
  // Draws once before the next paint, however many changes ask for it. Whatever is already
  // moving draws in that frame anyway.
  let soonFrame = 0
  function soon() {
    if (attached) soonFrame ||= requestAnimationFrame(now => {
      soonFrame = 0
      if (flying || peekFrame || screenFrame) return
      // The scenery's next frame can wait its turn from here, and the last one can't be
      // timed: this draws the whole room, which takes longer.
      idleLast = now
      stamina.forget()
      draw()
    })
  }
  // At once, for a canvas that was just resized (which clears it), a new theme (its view
  // transition holds every frame back), and code that runs in a frame already.
  function draw() {
    cancelAnimationFrame(soonFrame)
    soonFrame = 0
    const { zoom, z, inside: t, yaw, tilt } = current
    // The frame grows to the canvas's shape. A tall one (an upright phone's map) also sees the
    // room from a little higher and closer to its edges, which fills it better. A wide one (a
    // computer's) sees it from lower, where the room is less tall, so all of it can be bigger.
    const aspect = width / height
    const shape = bounds.width / bounds.height
    const extent = { width: Math.max(bounds.width, bounds.height * aspect), height: Math.max(bounds.height, bounds.width / aspect) }
    const tall = T.MathUtils.clamp((shape / aspect - 1) / .15, 0, 1) * current.overview * (1 - t)
    const wide = T.MathUtils.clamp((aspect / shape - 1) / .06, 0, 1) * current.overview * (1 - t)
    const low = computer.matches ? wide : 0
    const stage = looks.stage(low)
    const lower = pitch => pitch + .12 * tall - Math.min(.14, Math.max(0, pitch - .2)) * low
    const pitch = lower(current.pitch)
    const y = current.y - stage.drop * current.overview * (1 - t)
    const angle = current.angle + sway
    const camera = lens = t > 0 ? perspective : ortho
    // A computer's map has its corners free, so the room can come nearer the top and bottom.
    const roomy = T.MathUtils.lerp(.92, .96, T.MathUtils.clamp((width - 640) / 120, 0, 1))
    const filled = (angle, pitch) => overviewZoom(angle, pitch, extent, T.MathUtils.lerp(.92, .985, Math.max(tall, low)), T.MathUtils.lerp(roomy, .985, low)) / defaultView.zoom
    let fit = filled(angle, pitch)
    // Turned, a room is narrower and could be bigger, but its scenery isn't, and would be cut off.
    if (stage.fit < 1) fit = T.MathUtils.lerp(fit, Math.min(fit, filled(defaultView.angle, lower(defaultView.pitch))), low)
    // A close-up on a wide canvas (a phone's projects) has space at its sides, so it comes a
    // little nearer, and to the right, as the wall ends on the left.
    const near = T.MathUtils.lerp(T.MathUtils.clamp(aspect / shape, 1, 1.2), 1, Math.max(current.overview, t))
    const x = current.x + (near - 1) * 1.6
    ortho.right = extent.width / 2
    ortho.left = -ortho.right
    ortho.top = extent.height / 2
    ortho.bottom = -ortho.top
    const scale = near * zoom * T.MathUtils.lerp(1, fit, current.overview) * T.MathUtils.lerp(1, stage.fit, current.overview * (1 - t))
    direction.set(Math.sin(angle) * Math.cos(pitch), Math.sin(pitch), Math.cos(angle) * Math.cos(pitch))
    if (t > 0) {
      // Move in from a long lens while matching the outgoing orthographic
      // frame. At t=1 the eye stays fixed and dragging only turns the head.
      const distance = current.distance / Math.max(.001, t)
      const span = Math.max(current.height, current.span / aspect)
      const size = T.MathUtils.lerp(extent.height / scale, span, t)
      camera.fov = T.MathUtils.radToDeg(2 * Math.atan(size / (2 * distance)))
      camera.aspect = aspect
      camera.near = Math.max(.035, distance - 14)
      camera.far = distance + 24
      eye.set(current.eyeX, current.eyeY, current.eyeZ).addScaledVector(direction, -current.distance)
      eye.lerp(projected.set(x, y, z), 1 - t)
      camera.position.copy(eye).addScaledVector(direction, distance)
      direction.set(Math.sin(angle + yaw) * Math.cos(pitch + tilt), Math.sin(pitch + tilt), Math.cos(angle + yaw) * Math.cos(pitch + tilt))
      camera.lookAt(eye.copy(camera.position).sub(direction))
    } else {
      camera.position.set(x,y,z).addScaledVector(direction, 16 / Math.cos(pitch))
      camera.lookAt(x,y,z)
      camera.zoom = scale
    }
    enclosure.visible = t > 0 && Math.abs(camera.position.x) < 4.26 && Math.abs(camera.position.z) < 3.32 && camera.position.y < 5.26
    camera.updateProjectionMatrix()
    left.visible = t > 0 || camera.position.x > 0
    back.visible = t > 0 || camera.position.z > 0
    looks.squeeze(low)
    castShadows()
    looks.render(camera, width, 1 - current.overview, t, low)
    if (!idleFrame && looks.scenic && looks.lively) wake()
    const labels = []
    for (const pin of pins) {
      const { element, point, onLeft, label, halfWidth } = pin
      looks.shift(element.dataset.wall, projected.copy(point))
      projected.project(camera)
      // Inside the room a label waits at the edge for a little, as About & blog starts there.
      const past = label ? .15 * t : 0
      element.hidden = Math.abs(projected.z) > 1 || (onLeft && !left.visible)
        || Math.abs(projected.x) > .95 + past || Math.abs(projected.y) > .94 + past
      pin.x = (projected.x + 1) * width / 2
      pin.y = (1 - projected.y) * height / 2
      if (label && !element.hidden && element.style.visibility === 'visible') labels.push({ pin, x: pin.x, y: pin.y, halfWidth })
    }
    // In landscape the map can be only 205px wide. Its column has space beside
    // the canvas for the labels, except inside the room where the edges clip.
    const margin = !t && current.overview === 1 ? Math.max(0, (255 - width) / 2) : 0
    // From inside, the room's labels reach the bottom, where the buttons may be.
    placeLabels(labels, width, height - covered * t, margin).forEach((place, i) => {
      const { pin } = labels[i]
      if (place) [pin.x, pin.y] = place
      else pin.element.hidden = true
    })
    for (const pin of pins) {
      const { element, point, label } = pin
      const { x: px, y: py } = pin
      // Inside the room the canvas clips, so an open label slides in from its edges.
      if (label && pin.openHalf && !element.hidden) {
        const nudge = T.MathUtils.clamp(px, pin.openHalf, width - pin.openHalf) - px
        element.style.setProperty('--nudge', Math.round(nudge) + 'px')
      }
      if (pin.size && !element.hidden) {
        const { width: w, height: h } = pin.size
        // Project the corners too, keeping both pointer and touch targets
        // aligned with the cases as the viewer looks around.
        projected.copy(point)
        projected.y += h / 2
        projected.z += w / 2
        projected.project(camera)
        pin.halfWidth = Math.abs(px - (projected.x + 1) * width / 2)
        pin.halfHeight = Math.abs(py - (1 - projected.y) * height / 2)
        element.style.width = 2 * pin.halfWidth + 'px'
        element.style.height = 2 * pin.halfHeight + 'px'
      }
      element.style.left = px + 'px'
      element.style.top = py + 'px'
    }
  }
  function measureLabels() {
    for (const pin of pins) {
      if (!pin.label) continue
      pin.element.hidden = false
      pin.halfWidth = pin.element.offsetWidth / 2 + 3
      if (pin.open) pin.openHalf = pin.open.offsetWidth / 2 + 6
    }
  }
  function measureCover() {
    const toolbar = canvas.closest('.model')?.querySelector('.model-toolbar')?.getBoundingClientRect()
    const view = canvas.getBoundingClientRect()
    // In a close-up they're along its top.
    covered = toolbar && toolbar.top > view.top + view.height / 2 ? Math.max(0, view.bottom - toolbar.top) : 0
  }
  function resize() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    measureLabels()
    measureCover()
    const w = Math.max(1, Math.min(1600, Math.round(width*T.MathUtils.clamp(devicePixelRatio,1.5,2))))
    renderer.setSize(w,Math.max(1, Math.round(w * height / width)),false)
    draw()
  }
  // Resizing the WebGL drawing buffer during a ResizeObserver callback can
  // trigger another layout pass in WebKit when the viewport rotates.
  let resizeFrame
  const observer = new ResizeObserver(() => {
    if (width === canvas.clientWidth && height === canvas.clientHeight) return
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(resize)
  })
  function fontLoaded() {
    measureLabels()
    screens.rest()
    notebook.paint()
    soon()
  }
  // Some looks move a little at rest (petals, torches). Only while on screen, and never
  // under reduced motion; clay asks for no frames. draw() starts it again when the
  // surroundings come back into view, or after a machine too slow for it has stopped.
  function idle(now) {
    const rate = looks.lively
    const timing = stamina.timing(now)
    const going = rate && looks.scenic
    const tired = going && stamina.tired()
    if (tired) looks.halt()
    idleFrame = going && !tired ? requestAnimationFrame(idle) : 0
    if (!idleFrame || flying || peekFrame || screenFrame || hidden) return stamina.forget()
    if (timing || now - idleLast < 1000 / rate - 4) return
    idleLast = now
    // Not while a look arrives (60): its shaders are still being compiled.
    if (rate < 60) stamina.drew(now)
    // Everything that changes the room draws it, so at rest it's as last drawn.
    if (!looks.breathe()) draw()
  }
  function wake() {
    cancelAnimationFrame(idleFrame)
    stamina.forget()
    idleFrame = attached && shown ? requestAnimationFrame(idle) : 0
  }
  const onScreen = new IntersectionObserver(([entry]) => {
    shown = entry.isIntersecting
    wake()
  })
  function attach() {
    if (attached) return
    attached = true
    bindPins()
    observer.observe(canvas)
    onScreen.observe(canvas)
    document.fonts?.addEventListener('loadingdone', fontLoaded)
    resize()
  }
  function detach() {
    if (!attached) return
    wipe?.()
    attached = false
    asked += 1
    stopPeek()
    drag = null
    document.fonts?.removeEventListener('loadingdone', fontLoaded)
    observer.disconnect()
    cancelAnimationFrame(resizeFrame)
    cancelAnimationFrame(frame)
    cancelAnimationFrame(soonFrame)
    soonFrame = 0
    cancelAnimationFrame(screenFrame)
    screenFrame = 0
    cancelAnimationFrame(idleFrame)
    idleFrame = 0
    shown = false
    onScreen.disconnect()
    land()
    pins = []
    arriving = false
    onArrival = onLanding = undefined
  }
  // The projects' screens, one of them the MacBook's. They run apart from the camera, and
  // leave the drawing to it while it's moving.
  const mac = openMac(soon)
  mac.set('idle', true)
  notebook.paint()
  let tv // the fantasy season, while the TV shows it
  let screenFrame = 0
  const screenPace = createPace(100)
  let asked = 0 // counts calls to demo(), as only the latest matters
  function runScreens(now) {
    const dt = screenPace.next(now) / 1000
    const macMoving = mac.step(dt)
    const demoMoving = screens.step(dt, reduce.matches)
    const tvMoving = tv?.step(dt, now)
    const pagesMoving = notebook.step(dt, reduce.matches)
    const stirring = stir.step(dt, reduce.matches)
    if (!flying && !peekFrame) draw()
    screenFrame = macMoving || demoMoving || tvMoving || pagesMoving || stirring ? requestAnimationFrame(runScreens) : 0
  }
  function startScreens() {
    if (screenFrame) return
    screenPace.stop()
    screenFrame = requestAnimationFrame(runScreens)
  }
  function illuminate() {
    room.illuminate(...light, look)
    looks.light(...light)
  }
  looks.set(look)
  illuminate()
  attach()
  shelfArt.load()
  // The Draft Assistant's screenshots are 260 KB, so they wait for someone to point at it or
  // open it. A small picture stands in once the room has settled, unless data saving is on.
  const later = navigator.connection?.saveData ? 0 : setTimeout(() => screens.loadResting().then(soon), 1500)
  // No render loop at rest. Stop as soon as the camera reaches the requested view.
  function move() {
    cancelAnimationFrame(frame)
    const elapsed = pace.next(performance.now())
    flying = true
    const easing = 1 - Math.exp(-elapsed / (target.inside || current.inside ? 108 : 67))
    let moving = lift(reduce.matches ? null : highlighted, reduce.matches ? 1 : easing)
    for (const key of Object.keys(current)) {
      const delta = target[key]-current[key]
      if (reduce.matches || drag || Math.abs(delta) < .002) current[key] = target[key]
      else {
        current[key] += delta * easing
        moving = true
      }
    }
    draw()
    if (moving) frame = requestAnimationFrame(move)
    else {
      land()
      arriving = false
      const then = onArrival
      const landed = onLanding
      onArrival = onLanding = undefined
      then?.()
      landed?.()
    }
  }
  function land() {
    flying = false
    pace.stop()
  }
  // Fold an unfinished swing into the camera so the next move starts from what's on screen.
  function stopPeek() {
    if (!peekFrame) return
    cancelAnimationFrame(peekFrame)
    peekFrame = 0
    current.angle += sway
    target.angle += sway
    sway = 0
    settlePeek(false)
  }
  // A new style comes down over the old one, as the site's theme does (index.css): the old one
  // stays on top as a picture, cut away from the top as the new one is let in.
  let wipe
  // While a new style waits for its first frame. Nothing paces the drawing of a canvas out of
  // sight, and frame after frame would pile up ahead of the wipe.
  let hidden = false
  function cover() {
    wipe?.()
    if (!attached || !shown || reduce.matches || !canvas.animate) return
    draw() // or there may be nothing on the canvas to copy
    const picture = document.createElement('canvas')
    picture.width = canvas.width
    picture.height = canvas.height
    picture.className = 'look-before'
    picture.getContext('2d').drawImage(canvas, 0, 0)
    canvas.after(picture)
    // The picture is clear around the room, where the new style would show before its turn.
    canvas.style.clipPath = 'inset(0 0 100% 0)'
    hidden = true
    const view = canvas.closest('.model-view')
    view?.setAttribute('data-wiping', '')
    let moves = []
    wipe = () => {
      wipe = undefined
      for (const move of moves) move.cancel()
      picture.remove()
      canvas.style.clipPath = ''
      hidden = false
      view?.removeAttribute('data-wiping')
    }
    const mine = wipe
    return () => {
      if (wipe !== mine) return // another style came, or the page left
      hidden = false
      const timing = { duration: 650, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'both' }
      moves = [
        canvas.animate({ clipPath: ['inset(0 0 100% 0)', 'inset(0)'] }, timing),
        picture.animate({ clipPath: ['inset(0)', 'inset(100% 0 0 0)'] }, timing),
      ]
      const done = wipe
      moves[1].onfinish = () => done?.()
    }
  }
  // Once the graphics card has drawn what it was given. A style's first frame can take it a
  // while, and a wipe started before that was over before it showed.
  function shownOnCard() {
    const gl = renderer.getContext()
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!sync) return Promise.resolve() // the context was lost
    gl.flush()
    return new Promise(resolve => {
      const check = () => {
        if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return requestAnimationFrame(check)
        gl.deleteSync(sync)
        resolve()
      }
      requestAnimationFrame(check)
    })
  }
  let wanted = look
  let disposed = false
  return {
    // Kept between pages (keptRoom.js): detach when a page leaves, then put the camera
    // back to a page's starting view and attach to the next page's controls.
    attach,
    detach,
    reset(view = 'home') {
      stopPeek()
      cancelAnimationFrame(frame)
      land()
      stamina.reset()
      drag = null
      asked += 1
      // The room as every page expects it: each screen showing how its demo ends.
      mac.set('idle', true)
      arriving = false
      onArrival = undefined
      screens.show(null)
      screens.point(null)
      screens.step(1, true)
      if (tv) tv = showSeason()
      stir.set(null)
      stir.step(1, true)
      notebook.set(null)
      notebook.step(0, true)
      highlighted = null
      lift(null, 1)
      pose(view)
    },
    lost: () => renderer.getContext().isContextLost(),
    // Turn the room a little way and let it settle back, to show that it turns.
    // Resolves true once it has played; false if it was skipped or interrupted.
    peek() {
      if (reduce.matches || drag || peekFrame || target.inside) return Promise.resolve(false)
      return new Promise(resolve => {
        const begin = performance.now()
        const step = now => {
          const t = Math.min(1, (now - begin) / 1800)
          sway = .42 * Math.sin(2 * Math.PI * t) * (1 - t) ** 1.5
          draw()
          if (t < 1) peekFrame = requestAnimationFrame(step)
          else {
            peekFrame = 0
            sway = 0
            resolve(true)
          }
        }
        settlePeek = resolve
        peekFrame = requestAnimationFrame(step)
      })
    },
    lift(id = null) {
      if (highlighted === id) return
      highlighted = id
      move()
    },
    // Brings a project's screen forward, as its row or the screen itself is pointed at.
    point(slug = null) {
      screens.point(slug)
      startScreens()
    },
    // Moves something in the area whose label is pointed at (model.js). On the shelf it's `id`.
    stir(area = null, id = null) {
      if (!attached) return
      stir.set(area, id)
      startScreens()
    },
    // The project whose screen is under the pointer, or null.
    screenAt,
    // The open project's screen. `play` runs its demo once the camera is there; otherwise it
    // shows how it ends. Without a project, they all do. Resolves false if there was nothing
    // to show: the Draft Assistant's screenshots didn't load.
    async demo(project, play) {
      if (!attached) return true
      onArrival = undefined
      const run = play && !reduce.matches
      const slug = project?.slug ?? null
      const onMac = slug === 'notchrouter'
      // The MacBook stands in front of the monitors, so its lid is down while another's open.
      // Already up, its notch goes straight back to the start, or Replay would have nothing to play.
      const lidUp = !project || onMac
      const id = asked += 1
      screens.show(slug, run)
      mac.set(!lidUp ? 'shut' : onMac && !run ? 'ask' : 'idle', reduce.matches || project && !run || onMac && mac.isUp())
      soon()
      startScreens()
      if (!project) return true
      const arrives = new Promise(resolve => {
        if (arriving) onArrival = resolve
        else resolve()
      })
      if (openFacts(project).screens) {
        const loaded = await screens.loadDraft()
        if (id !== asked || !attached) return true
        if (!loaded) return false
        // It has only just been drawn.
        screens.show(slug, run)
        soon()
      }
      if (!run) return true
      await arrives
      if (id !== asked || !attached) return true
      if (onMac) mac.set('ask')
      else screens.play()
      startScreens()
      return true
    },
    // Opens the notebook at a page, or shuts it. `still` skips the turning.
    read(page, still) {
      notebook.set(page)
      if (still) {
        notebook.step(0, true)
        soon()
      }
      startScreens()
    },
    // The fantasy season on the TV (seasonDrive.js), played once the camera is there, or shown
    // as it ends. Without one, the TV's game comes back.
    season(season, play) {
      if (!attached || !season && !tv) return
      onArrival = undefined
      tv = showSeason(season)
      const start = () => {
        tv?.play()
        startScreens()
      }
      if (!tv || !play || reduce.matches) tv?.end()
      else {
        tv.start()
        if (arriving) onArrival = start
        else start()
      }
      soon()
    },
    light(night, sky, festive) {
      if (night === light[0] && sky === light[1] && festive === light[2]) return
      light = [night, sky, festive]
      illuminate()
      draw()
    },
    // Whether what's around a moving style moves.
    animate(on) {
      looks.move(on)
      wake()
    },
    // Calls back with whether the machine was too slow for that, now and when it changes.
    // Returns how to stop.
    watch(callback) {
      watcher = callback
      callback(stamina.resting)
      return () => { if (watcher === callback) watcher = undefined }
    },
    // Gets a style ready to be drawn, in case it's chosen. Not while another is coming down,
    // which it would hold up.
    async warm(id) {
      while (!disposed && (wipe || wanted !== look)) await new Promise(resolve => setTimeout(resolve, 100))
      if (!disposed) await looks.warm(id, ortho)
    },
    // How the room is drawn (looks.js). The old style stays until the new one is ready.
    async look(id) {
      if (id === wanted) return
      wanted = id
      await looks.warm(id, ortho)
      if (disposed || id !== wanted || id === look) return
      const unveil = cover()
      look = id
      stamina.reset()
      looks.set(look)
      illuminate()
      if (!attached) return // attach() draws it
      draw()
      wake()
      if (!unveil) return
      await shownOnCard()
      unveil()
    },
    // Whether it took the pointer, which then ends in a lostpointercapture on the canvas.
    start(e) {
      if (!e.isPrimary || e.button !== 0) return false
      stopPeek()
      canvas.setPointerCapture(e.pointerId)
      drag = {
        x: e.clientX, y: e.clientY, angle: current.angle, pitch: current.pitch,
        yaw: unresist(current.yaw, ...yawRange, YAW_GIVE), tilt: unresist(current.tilt, ...tiltRange, TILT_GIVE),
      }
      // Caught while easing back from past the limit, the view stays under the finger.
      if (target.inside) for (const [key, range] of [['yaw', yawRange], ['tilt', tiltRange]]) {
        if (T.MathUtils.clamp(current[key], ...range) !== current[key]) target[key] = current[key]
      }
      return true
    },
    // Whether the drag has turned the room.
    drag(e) {
      if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return
      drag.moved = true
      if (target.inside) {
        const yaw = drag.yaw + (e.clientX - drag.x) * .004
        const tilt = drag.tilt + (drag.y - e.clientY) * .004
        // Under reduced motion it stops at the limit, as nothing would ease it back.
        current.yaw = target.yaw = reduce.matches ? T.MathUtils.clamp(yaw, ...yawRange) : resist(yaw, ...yawRange, YAW_GIVE)
        current.tilt = target.tilt = reduce.matches ? T.MathUtils.clamp(tilt, ...tiltRange) : resist(tilt, ...tiltRange, TILT_GIVE)
        draw()
        return true
      }
      target.angle = drag.angle + (drag.x-e.clientX)*.009
      target.pitch = T.MathUtils.clamp(drag.pitch + (e.clientY-drag.y)*.004, target.overview ? .22 : .05, Math.max(.85, drag.pitch))
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(move)
      return true
    },
    // The project's screen a press that didn't turn the room was on.
    tapScreen(e) {
      return drag && !drag.moved && e.isPrimary ? screenAt(e) : null
    },
    // Treat a tap on a row of tiny objects as a tap on its label. Hit-test
    // only on release so dragging across the same row can rotate the camera.
    tapBank(e) {
      if (!drag || drag.moved || !e.isPrimary || e.pointerType === 'mouse') return
      const rect = canvas.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      let nearest
      let distance = Infinity
      for (const pin of pins) {
        if (!pin.bank || pin.element.hidden || pin.element.style.visibility !== 'visible') continue
        const dx = Math.abs(x - pin.x)
        const dy = Math.abs(y - pin.y)
        const consoleBay = pin.bank === 'consoles'
        if (dx > (consoleBay ? width * .055 : pin.halfWidth + 2) ||
            dy > (consoleBay ? height * .08 : pin.halfHeight + 2)) continue
        if (dx < distance) {
          nearest = pin.bank
          distance = dx
        }
      }
      return nearest
    },
    end() {
      if (!drag) return
      drag = null
      if (!target.inside) return
      const yaw = T.MathUtils.clamp(target.yaw, ...yawRange)
      const tilt = T.MathUtils.clamp(target.tilt, ...tiltRange)
      if (yaw === target.yaw && tilt === target.tilt) return
      Object.assign(target, { yaw, tilt })
      move()
    },
    turn(sign) {
      stopPeek()
      if (target.inside) target.yaw = T.MathUtils.clamp(target.yaw - sign * .36, ...yawRange)
      else target.angle += sign * Math.PI / 6
      move()
    },
    // Runs `then` once the camera is where focus() sent it, or now if it's there already. On the
    // way, draw() hides the labels it can't see yet, and a hidden one can't take the focus.
    arrive(then) {
      if (arriving) onLanding = then
      else then()
    },
    // `still` jumps there, without the flight.
    focus(view, inside = false, still = false) {
      stopPeek()
      onLanding = undefined
      isolate(view, inside)
      const pose = views[view]
      current.angle = pose.angle + T.MathUtils.euclideanModulo(current.angle-pose.angle+Math.PI,Math.PI*2)-Math.PI
      Object.assign(target, defaultView, pose, { overview: view === 'home' ? 1 : 0 })
      if (inside) {
        // Going in can move the buttons without changing the canvas's size.
        measureCover()
        const { eye: [eyeX, eyeY, eyeZ], distance, height, span, angle, pitch, left, right } = insideViews[view]
        yawRange = [-right, left]
        // Never past straight down, where the view would flip over: the notebook is nearly there.
        tiltRange = [-.52, Math.min(.52, 1.5 - TILT_GIVE - pitch)]
        const position = { eyeX, eyeY, eyeZ, distance, height, span }
        if (!current.inside) Object.assign(current, position)
        Object.assign(target, position, { angle, pitch, inside: 1 })
      }
      if (reduce.matches || still) {
        cancelAnimationFrame(frame)
        land()
        Object.assign(current, target)
        if (still) mac.settle()
        // The new view can change the canvas's size, and the observer would say so a frame
        // late, with the labels painted in the wrong places until then.
        if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
          cancelAnimationFrame(resizeFrame)
          resize()
        }
        move()
        return
      }
      // A new area usually arrives with a new layout around the canvas (a phone's
      // collection), and the ticks before that paints were never seen: on an iPhone the
      // first visible frame was already most of the way in. Show the start pose now and
      // begin the move on the frame after the paint, counting from there.
      // Already there, there's nothing to move: not the camera, nor (at no speed, only
      // asking) anything on its way out of the shelf or back.
      const away = arriving || flying || lift(reduce.matches ? null : highlighted, 0)
        || Object.keys(current).some(key => Math.abs(target[key] - current[key]) >= .002)
      cancelAnimationFrame(frame)
      land()
      soon()
      if (!away) {
        Object.assign(current, target)
        return
      }
      arriving = true
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(move) })
    },
    dispose() {
      disposed = true
      clearTimeout(later)
      detach()
      stopPeek()
      shelfArt.dispose()
      looks.dispose()
      disposeMeshes(room.scene)
      renderer.dispose()
    },
  }
}
