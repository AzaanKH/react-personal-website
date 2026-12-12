import * as T from 'three'
import { frame as bounds, objectPositions, overviewZoom, views } from './framing'
import { buildRoom } from './model'

// Orthographic projection keeps the diorama and its HTML buttons in register.
export function mountRoom(canvas, season, light) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const { scene, left, back, illuminate, isolate, showProject } = buildRoom(season)
  const camera = new T.OrthographicCamera(-bounds.width/2, bounds.width/2, bounds.height/2, -bounds.height/2, .1, 60)
  const points = objectPositions()
  const pins = [...canvas.parentElement.querySelectorAll('[data-wall]')].map(element => ({
    element,
    shortcut: element.classList.contains('model-object'),
    point: new T.Vector3(...points[element.dataset.wall]),
    onLeft: ['window', 'shelf', 'helmet', 'cap'].includes(element.dataset.wall) || element.hasAttribute('data-narrow'),
  }))
  const projected = new T.Vector3()
  const defaultView = { ...views.home, overview: 1 }
  const current = { ...defaultView }
  const target = { ...defaultView }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  let frame
  let drag
  let activeProject
  let width, height
  function draw() {
    const { pitch, angle, zoom, x, y, z } = current
    camera.position.set(x+16*Math.sin(angle), y+16*Math.tan(pitch), z+16*Math.cos(angle))
    camera.lookAt(x,y,z)
    const fit = overviewZoom(angle, pitch) / defaultView.zoom
    camera.zoom = zoom * T.MathUtils.lerp(1, fit, current.overview)
    camera.updateProjectionMatrix()
    left.visible = camera.position.x > 0
    back.visible = camera.position.z > 0
    renderer.render(scene,camera)
    const placed = []
    for (const { element, point, onLeft, shortcut } of pins) {
      projected.copy(point).project(camera)
      element.hidden = (onLeft && !left.visible)
        || Math.abs(projected.x) > .95 || Math.abs(projected.y) > .94
      // At shallow angles several objects line up. Keep one usable shortcut
      // at that position. The full collection stays available in the room.
      if (shortcut && target.overview && !element.hidden) {
        const px = projected.x * width / 2
        const py = projected.y * height / 2
        element.hidden = placed.some(([x, y]) => Math.hypot(x - px, y - py) < 34)
        if (!element.hidden) placed.push([px, py])
      }
      element.style.left = (projected.x+1)*50 + '%'
      element.style.top = (1-projected.y)*50 + '%'
    }
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const w = Math.max(1, Math.min(1600, Math.round(width*T.MathUtils.clamp(devicePixelRatio,1.5,2))))
    renderer.setSize(w,Math.round(w*9.1/10.6),false)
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
  observer.observe(canvas)
  illuminate(...light)
  resize()
  // No render loop at rest. Stop as soon as the camera reaches the requested view.
  function move() {
    cancelAnimationFrame(frame)
    let moving = false
    for (const key of Object.keys(current)) {
      const delta = target[key]-current[key]
      if (reduce.matches || drag || Math.abs(delta) < .002) current[key] = target[key]
      else {
        current[key] += delta*.23
        moving = true
      }
    }
    draw()
    if (moving) frame = requestAnimationFrame(move)
  }
  return {
    project(value) {
      if (activeProject === value) return
      activeProject = value
      showProject(value)
      draw()
    },
    light(value, sky, festive) { illuminate(value, sky, festive); draw() },
    start(e) {
      if (!e.isPrimary || e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      drag = { x:e.clientX, y:e.clientY, angle:current.angle, pitch:current.pitch }
    },
    drag(e) {
      if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
      target.angle = drag.angle + (drag.x-e.clientX)*.009
      target.pitch = T.MathUtils.clamp(drag.pitch + (e.clientY-drag.y)*.004, target.overview ? .22 : .05, .85)
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(move)
    },
    end() { drag = null },
    turn(sign) { target.angle += sign*Math.PI/6; move() },
    zoom(close) { target.zoom = defaultView.zoom * (close ? 1.52 : 1); move() },
    focus(view) {
      isolate(view)
      const pose = views[view]
      current.angle = pose.angle + T.MathUtils.euclideanModulo(current.angle-pose.angle+Math.PI,Math.PI*2)-Math.PI
      Object.assign(target, defaultView, pose, { overview: view === 'home' ? 1 : 0 })
      move()
    },
    dispose() {
      observer.disconnect()
      cancelAnimationFrame(resizeFrame)
      cancelAnimationFrame(frame)
      scene.traverse(object => {
        object.geometry?.dispose()
        object.material?.map?.dispose()
        object.material?.dispose()
        object.shadow?.dispose()
      })
      renderer.dispose()
    },
  }
}
