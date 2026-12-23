// The Draft Assistant working on the desk's left monitor: a cursor presses the app's own
// "Compare top 4", its compare screen slides in, and the view moves in on the first two
// players. Both frames are real screenshots of the app, so when either is retaken, check
// BUTTON, FOUR and TWO below against it.
const WIDTH = 1600
const HEIGHT = 897
const BUTTON = { x: 1355, y: 548, w: 366, h: 70 } // its centre and size at 1600 wide
const FROM = { x: 860, y: 800 }
const PRESS = 1.85
const SLIDE = 2.05
const CLOSER = 3.1
const END = 3.9
// Parts of the compare screen, in its own pixels: the four cards, then the first two, which
// can be read on a phone. The height follows from the monitor's shape.
const FOUR = { x: 6, y: 124, w: 1352 }
const TWO = { x: 14, y: 128, w: 699 }
const clamp = value => Math.min(1, Math.max(0, value))
const easeInOut = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
const easeOut = t => 1 - (1 - t) ** 4

// Takes over the monitor's texture. `first` is a loaded image; without `second` it holds still.
export function draftDemo(texture, first, second) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  let clock = 0
  let playing = false
  texture.dispose()
  texture.image = canvas
  texture.anisotropy = 8

  function cursor(x, y, scale, opacity) {
    ctx.save()
    ctx.globalAlpha = opacity
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.beginPath()
    for (const [px, py] of [[0, 0], [0, 17], [4.4, 13.2], [7.2, 19.6], [10, 18.4], [7.2, 12.2], [12.6, 11.8]]) ctx.lineTo(px, py)
    ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.lineWidth = 2
    ctx.strokeStyle = '#fff'
    ctx.stroke()
    ctx.fillStyle = '#111'
    ctx.fill()
    ctx.restore()
  }

  function paint() {
    texture.needsUpdate = true
    ctx.drawImage(first, 0, 0, WIDTH, first.naturalHeight * WIDTH / first.naturalWidth)
    if (!playing) return
    const travel = easeInOut(clamp((clock - 1) / .75))
    const pressed = clock > PRESS && clock < PRESS + .17
    const slide = easeOut(clamp((clock - SLIDE) / .5))
    if (travel > .9 && slide < 1) {
      ctx.fillStyle = pressed ? '#ffffff3d' : '#ffffff17'
      ctx.beginPath()
      ctx.roundRect(BUTTON.x - BUTTON.w / 2, BUTTON.y - BUTTON.h / 2, BUTTON.w, BUTTON.h, 12)
      ctx.fill()
    }
    if (slide > 0) {
      const closer = easeInOut(clamp((clock - CLOSER) / .8))
      const [x, y, w] = ['x', 'y', 'w'].map(key => FOUR[key] + (TWO[key] - FOUR[key]) * closer)
      ctx.globalAlpha = Math.min(1, slide * 2)
      ctx.drawImage(second, x, y, w, w * HEIGHT / WIDTH, 0, (1 - slide) * 170, WIDTH, HEIGHT)
      ctx.globalAlpha = 1
    }
    const visible = clamp((clock - .8) / .2) * (1 - clamp((clock - SLIDE) / .2))
    if (visible) {
      const x = FROM.x + (BUTTON.x + 40 - FROM.x) * travel
      const y = FROM.y + (BUTTON.y + 6 - FROM.y) * travel - Math.sin(travel * Math.PI) * 40
      cursor(x, y, pressed ? 3.1 : 3.6, visible)
    }
  }
  paint()

  return {
    play(on) {
      const next = on && Boolean(second?.naturalWidth)
      if (next === playing) return
      playing = next
      clock = 0
      paint()
    },
    // Straight to how it ends.
    end() {
      playing = Boolean(second?.naturalWidth)
      clock = END + 1
      paint()
    },
    // One frame. False once it has finished.
    step(dt) {
      if (!playing || clock > END) return false
      clock += dt
      paint()
      return clock <= END
    },
  }
}
