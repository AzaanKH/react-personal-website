import * as T from 'three'
import wallpaper from '../components/projects/notch-sunset.svg'

// The MacBook on the desk, with NotchRouter in its notch. The lid is a group that turns on
// its hinge (model.js); the screen is a canvas on the inside of it.
//   shut  the lid is closed, out of the way of a monitor's open project
//   idle  open, with a request waiting in the notch: the room at rest
//   ask   an agent asks for approval: NotchRouter's demo
const WIDTH = 1280
const HEIGHT = 800
const SCALE = 3.2 // canvas pixels per point: the screen is 400 points wide
const MENU_BAR = 25
const OPEN_ANGLE = 1.88
const ORANGE = '#ff9f0a'
const NOTCH = {
  rest: { w: 112, h: MENU_BAR, r: 9, ear: 5 },
  waiting: { w: 324, h: MENU_BAR + 3, r: 11, ear: 6 },
  asking: { w: 344, h: 164, r: 24, ear: 7 },
}
const SHOWS = { idle: 'waiting', ask: 'asking' } // the notch each mode ends on
const clamp = value => Math.min(1, Math.max(0, value))

// Moves { x, v } towards the goal. True while it's still moving.
function spring(state, goal, dt, stiffness, damping) {
  // Steps of at most 25ms: a slow frame taken in longer ones would overshoot more and more.
  const steps = Math.max(4, Math.ceil(dt / .025))
  for (let i = 0; i < steps; i++) {
    state.v += (stiffness * (goal - state.x) - 2 * damping * Math.sqrt(stiffness) * state.v) * dt / steps
    state.x += state.v * dt / steps
  }
  if (Math.abs(goal - state.x) > .004 || Math.abs(state.v) > .02) return true
  state.x = goal
  state.v = 0
  return false
}

export function macbook(hinge, onLoad) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const screen = new T.Mesh(new T.PlaneGeometry(.965, .603), new T.MeshBasicMaterial({ map }))
  screen.rotation.x = Math.PI / 2
  screen.position.set(0, -.006, .327)
  hinge.add(screen)

  const sunset = new Image()
  sunset.onload = () => {
    paint()
    onLoad()
  }
  sunset.src = wallpaper

  let mode = 'shut'
  // The notch it's heading for, and the one whose content is showing: content empties
  // before the outline moves, then returns as it settles, as it does in the app.
  let notch = 'rest'
  let shown = 'rest'
  let content = 1
  let light = 0
  let wait = 0 // seconds until a request arrives
  const lid = { x: 0, v: 0 }
  const outline = Object.fromEntries(Object.entries(NOTCH.rest).map(([key, x]) => [key, { x, v: 0 }]))

  // `most` squeezes a line that a wider fallback font would push out of the notch.
  function text(value, x, y, size, color, weight = 600, align = 'left', most) {
    ctx.font = `${weight} ${size}px -apple-system, "SF Pro Text", system-ui, sans-serif`
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.fillText(value, x, y, most)
  }
  function dot(x, y, radius, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 7)
    ctx.fill()
  }
  function paint() {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.fillStyle = '#0b0a10'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    map.needsUpdate = true
    if (!light) return
    ctx.globalAlpha = light
    if (sunset.naturalWidth) ctx.drawImage(sunset, 0, 0, WIDTH, HEIGHT)
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
    ctx.fillStyle = '#0006'
    ctx.fillRect(0, 0, 400, MENU_BAR)
    const { w: { x: w }, h: { x: h }, r: { x: r }, ear: { x: ear } } = outline
    // The menu bar's items give way as the notch widens over them.
    ctx.globalAlpha = light * (1 - clamp((w - 200) / 80))
    text('Finder', 14, 17, 11.5, '#fff')
    text('Mon 9:41', 386, 17, 11.5, '#fffc', 500, 'right')
    ctx.globalAlpha = 1
    const x = 200 - w / 2
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.moveTo(x - ear, 0)
    ctx.quadraticCurveTo(x, 0, x, ear)
    ctx.lineTo(x, h - r)
    ctx.quadraticCurveTo(x, h, x + r, h)
    ctx.lineTo(x + w - r, h)
    ctx.quadraticCurveTo(x + w, h, x + w, h - r)
    ctx.lineTo(x + w, ear)
    ctx.quadraticCurveTo(x + w, 0, x + w + ear, 0)
    ctx.fill()
    if (shown === 'waiting') {
      ctx.save()
      ctx.clip()
      ctx.globalAlpha = content
      const left = 200 - NOTCH.waiting.w / 2
      dot(left + 19, 14, 8, ORANGE + '38')
      dot(left + 19, 14, 3.4, ORANGE)
      text('Claude', left + 32, 18.2, 12, '#f5f5f4')
      text('Review', left + NOTCH.waiting.w - 13, 18.2, 12, ORANGE, 600, 'right')
      ctx.restore()
    }
    if (shown === 'asking') {
      ctx.save()
      ctx.clip()
      ctx.globalAlpha = content
      dot(52, 46, 10, ORANGE + '38')
      dot(52, 46, 4.4, ORANGE)
      text('Claude Code', 70, 51.5, 16, '#d6d3d1')
      text('Needs review', 352, 51.5, 16, ORANGE, 600, 'right')
      text('Review checkout changes', 48, 88, 24, '#f5f5f4', 700, 'left', 304)
      ctx.fillStyle = ORANGE
      ctx.beginPath()
      ctx.roundRect(48, 106, 304, 40, 12)
      ctx.fill()
      text('Open session', 200, 132.5, 18, '#1c1204', 700, 'center')
      ctx.restore()
    }
    // The camera itself.
    dot(200, 11, 4, '#17171c')
    dot(200, 11, 1.7, '#2b3a5c')
  }

  const laptop = {
    // `still` jumps to the end: reduced motion, or a page arriving with the lid already up.
    set(next, still) {
      if (next === mode && !still) return
      mode = next
      wait = SHOWS[next] ? .95 : 0
      if (!SHOWS[next]) notch = 'rest'
      if (!still) return
      wait = 0
      notch = shown = SHOWS[next] ?? 'rest'
      content = 1
      light = next === 'shut' ? 0 : 1
      Object.assign(lid, { x: next === 'shut' ? 0 : OPEN_ANGLE, v: 0 })
      for (const key in outline) Object.assign(outline[key], { x: NOTCH[notch][key], v: 0 })
      hinge.rotation.x = -lid.x
      paint()
    },
    // One frame. False once everything has settled.
    step(dt) {
      const open = mode !== 'shut'
      if (wait > 0) {
        wait -= dt
        if (wait <= 0) notch = SHOWS[mode]
      }
      let moving = spring(lid, open ? OPEN_ANGLE : 0, dt, open ? 62 : 90, open ? .8 : 1)
      if (lid.x < 0) Object.assign(lid, { x: 0, v: 0 })
      hinge.rotation.x = -lid.x
      const before = light
      light = open ? clamp((lid.x - 1) / .7) : Math.min(light, clamp((lid.x - .2) / .8))
      if (before !== light) moving = true
      if (shown !== notch) {
        content = Math.max(0, content - dt / .1)
        if (!content) shown = notch
        moving = true
      } else {
        if (content < 1) {
          content = Math.min(1, content + dt / .2)
          moving = true
        }
        for (const key in outline) moving = spring(outline[key], NOTCH[notch][key], dt, 215, .8) || moving
      }
      if (moving) paint()
      return moving || wait > 0
    },
    // Where the lid is, not where it's going.
    isUp: () => lid.x > OPEN_ANGLE - .1,
    // Jumps to how the current mode ends.
    settle: () => laptop.set(mode, true),
  }
  return laptop
}
