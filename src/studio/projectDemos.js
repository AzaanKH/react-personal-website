// What the desk's left monitor plays when a project is opened in the Room: a few seconds, once,
// ending on a frame that can be read by itself. The Draft Assistant has its own, made of real
// screenshots (draftDemo.js), and NotchRouter plays on the MacBook (macbook.js).
//
// The numbers are the case studies' (data/projects.js; a test checks). On a phone the screen is
// about 340px across, so nothing here is set smaller than 44px.
const WIDTH = 1280
const HEIGHT = 720
const SANS = '"Space Grotesk", system-ui, sans-serif'
const MONO = 'ui-monospace, Menlo, Consolas, monospace'
const clamp = value => Math.min(1, Math.max(0, value))
const easeOut = t => 1 - (1 - t) ** 4
const easeInOut = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
const mix = (a, b, t) => a + (b - a) * t
// How far along a part that starts at `from` and lasts `length` is, from 0 to 1.
const part = (t, from, length, ease = easeOut) => ease(clamp((t - from) / length))

function brush(ctx) {
  const faded = (opacity, draw) => {
    if (opacity <= 0) return
    ctx.save()
    ctx.globalAlpha *= opacity
    draw()
    ctx.restore()
  }
  return {
    ctx, faded,
    fill(color) {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, WIDTH, HEIGHT)
    },
    box(x, y, w, h, color, r = 0, edge) {
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, r)
      ctx.fillStyle = color
      ctx.fill()
      if (!edge) return
      ctx.lineWidth = 4
      ctx.strokeStyle = edge
      ctx.stroke()
    },
    dot(x, y, r, color) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 7)
      ctx.fillStyle = color
      ctx.fill()
    },
    text(value, x, y, size, color, { weight = 600, align = 'left', font = SANS } = {}) {
      ctx.font = `${weight} ${size}px ${font}`
      ctx.textAlign = align
      ctx.fillStyle = color
      ctx.fillText(value, x, y)
    },
  }
}

// Two likely ranges open out from each projection, then the higher one is picked.
function startSit({ fill, box, dot, text, faded }, t) {
  const pale = '#a9c9b5', white = '#f7fff9', green = '#7fe3ab', blue = '#4d8fc4'
  const at = points => 64 + points * 34
  const picked = part(t, 1.35, .35)
  fill('#173a29')
  text('Week 5 · Running backs', 64, 88, 46, pale, { weight: 500 })
  faded(1 - part(t, 1.3, .15), () => text('Williams or Cook?', 64, 186, 88, white, { weight: 700 }))
  faded(picked, () => {
    text('Start Kyren Williams', 64, 186, 88, white, { weight: 700 })
    text('3.1 more projected points', 64, 256, 50, green)
  })
  for (const [i, [name, score, low, high]] of [['Williams', 18.7, 9.8, 32.7], ['Cook', 15.6, 7.1, 28.7]].entries()) {
    const y = 372 + i * 168, wins = i === 0
    const grown = part(t, .3 + i * .15, .7)
    faded(wins ? 1 : 1 - picked * .5, () => {
      text(name, 64, y, 60, white)
      faded(part(t, .25 + i * .15, .3), () => text(score.toFixed(1), 1216, y, 76, wins && picked > .5 ? green : white, { weight: 700, align: 'right' }))
      box(64, y + 34, 1152, 36, '#0f2a1d', 18)
      const [from, to] = [at(mix(score, low, grown)), at(mix(score, high, grown))]
      if (grown) box(from, y + 34, to - from, 36, blue, 18)
      if (wins) faded(picked, () => box(from, y + 34, to - from, 36, green, 18))
      dot(at(score), y + 52, 26, '#173a29')
      dot(at(score), y + 52, 18, white)
    })
  }
  text('Bars show where 8 in 10 scores land', 64, 676, 44, pale, { weight: 500 })
}

// An assistant finds what holds a port, and has to ask before it ends it.
function devenv({ ctx, fill, box, dot, text, faded }, t) {
  const white = '#f2f7fb', green = '#85e5bf', gold = '#ffcc79', dim = '#8fa6b8'
  fill('#101c28')
  for (const [i, color] of ['#ff946f', gold, green].entries()) dot(76 + i * 44, 62, 13, color)
  text('DevEnv MCP', 1216, 78, 44, dim, { align: 'right' })
  const line = (from, y, draw) => {
    const shown = part(t, from, .25)
    faded(shown, () => {
      ctx.translate(0, (1 - shown) * 18)
      draw(y)
    })
  }
  line(.15, 178, y => text('What’s using port 3000?', 64, y, 66, white, { weight: 700 }))
  line(.6, 262, y => text('devenv_port_list()', 64, y, 48, green, { font: MONO }))
  line(1, 336, y => text('node · PID 4812', 64, y, 56, white, { font: MONO }))
  const asked = part(t, 1.6, .5)
  faded(asked, () => {
    ctx.translate(0, (1 - asked) * 60)
    box(64, 388, 1152, 280, '#1b2f42', 34, gold)
    text('Waiting for your confirmation', 108, 456, 46, gold)
    text('Stop node on port 3000?', 108, 530, 60, white, { weight: 700 })
    box(108, 562, 250, 78, '#2c465e', 39)
    text('Cancel', 233, 617, 46, white, { align: 'center' })
    box(382, 562, 210, 78, gold, 39)
    text('Stop', 487, 617, 46, '#1b1408', { align: 'center' })
  })
}

// Five servers lose half their links. The three that still reach each other are a majority.
function paxos({ ctx, fill, dot, text, faded }, t) {
  const white = '#fffbf5', violet = '#bab2ff', green = '#85e5bf', amber = '#ffb27a', dim = '#6d6896'
  const split = part(t, .55, .5, easeInOut)
  const agreed = part(t, 2.05, .35)
  const Y = 330
  const xs = [170, 400, 630, 840, 1070].map((x, i) => x + (i < 3 ? -30 : 50) * split)
  fill('#1b1836')
  faded(1 - part(t, .45, .2), () => text('Five servers, one log', 640, 124, 68, white, { weight: 700, align: 'center' }))
  faded(part(t, .7, .25), () => text('The network splits 3–2', 640, 124, 68, white, { weight: 700, align: 'center' }))
  ctx.lineWidth = 8
  for (let i = 0; i < 4; i++) faded(i === 2 ? 1 - split : 1, () => {
    ctx.strokeStyle = dim
    ctx.beginPath()
    ctx.moveTo(xs[i], Y)
    ctx.lineTo(xs[i + 1], Y)
    ctx.stroke()
  })
  // The break, drawn downwards.
  ctx.strokeStyle = amber
  ctx.setLineDash([26, 20])
  ctx.beginPath()
  ctx.moveTo(745, 200)
  if (split) ctx.lineTo(745, 200 + 420 * split)
  ctx.stroke()
  ctx.setLineDash([])
  // Each side's leader asks the rest of it, and they answer.
  const asking = part(t, 1.1, .4, easeInOut), answer = part(t, 1.55, .4, easeInOut)
  if (asking > 0 && answer < 1) for (const [from, to] of [[0, 1], [0, 2], [3, 4]]) {
    const along = answer || asking, [a, b] = answer ? [to, from] : [from, to]
    dot(mix(xs[a], xs[b], along), Y - 78 - Math.sin(along * Math.PI) * 44 * (to - from), 16, white)
  }
  xs.forEach((x, i) => {
    dot(x, Y, 70, violet)
    faded(agreed, () => dot(x, Y, 70, i < 3 ? green : amber))
    text(String(i + 1), x, Y + 22, 62, '#1b1836', { weight: 700, align: 'center' })
  })
  faded(agreed, () => {
    for (const [x, count, says, color] of [[xs[1], '3 of 5 agree', 'Write saved', green], [(xs[3] + xs[4]) / 2, '2 of 5', 'Waiting', amber]]) {
      text(count, x, 496, 60, white, { weight: 700, align: 'center' })
      text(says, x, 568, 52, color, { align: 'center' })
    }
  })
}

const demos = { 'start-sit': [startSit, 2], 'devenv-mcp': [devenv, 2.4], paxos: [paxos, 2.6] }
export const DEMOS = Object.keys(demos)

// Takes over the monitor's texture, fading from what was on it. Nothing for a project that
// isn't here.
export function projectDemo(texture, slug) {
  if (!demos[slug]) return undefined
  const [paintAt, length] = demos[slug]
  const before = texture.image
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const kit = brush(canvas.getContext('2d'))
  let clock = 0
  let playing = false
  texture.dispose()
  texture.image = canvas
  texture.anisotropy = 8
  function paint() {
    texture.needsUpdate = true
    paintAt(kit, clock)
  }
  return {
    // Until it plays, what was there before.
    start() {
      texture.needsUpdate = true
      kit.faded(1, () => kit.ctx.drawImage(before, 0, 0, WIDTH, HEIGHT))
    },
    play(on) {
      playing = on
      clock = 0
    },
    end() {
      playing = false
      clock = length
      paint()
    },
    // One frame. False once it has finished.
    step(dt) {
      if (!playing || clock >= length) return false
      clock = Math.min(length, clock + dt)
      paint()
      kit.faded(1 - clamp(clock / .2), () => kit.ctx.drawImage(before, 0, 0, WIDTH, HEIGHT))
      return clock < length
    },
  }
}
