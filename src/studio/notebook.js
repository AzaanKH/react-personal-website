import * as T from 'three'
import { inShort } from '../data/about'
import { posts, formatPostDate } from '../lib/posts'
import { NOTEBOOK } from './framing'

// What's on the ottoman: the notebook with About and the blog in it. It's shut on the map, and
// opens as the camera comes to it. On a phone a page is about 165px across, so nothing on one is
// set smaller than 48px of its 720. The panel beside it has everything in full.
const { x: X, y: Y, z: Z, turn, page: [W, D] } = NOTEBOOK
const PAGE = { width: 720, height: 960 }
const PAPER = '#fff9ea', INK = '#2b2130', SOFT = '#6d5a60', RED = '#b8402a', RULE = '#e2d3bd'
const SERIF = '"Cormorant Garamond", Georgia, serif'
const SANS = '"Space Grotesk", system-ui, sans-serif'
const MARGIN = 58

const written = posts.filter(post => !post.draft)

// `value` in lines no wider than `width`, at most `most` of them, in the font `ctx` has now. What
// doesn't fit, or a single word that's too long, ends in an ellipsis.
export function wrap(ctx, value, width, most) {
  const fits = line => ctx.measureText(line).width <= width
  const cut = line => {
    while (line && !fits(line + '…')) line = line.slice(0, -1)
    return line.trimEnd() + '…'
  }
  const lines = []
  for (const word of value.split(' ')) {
    const longer = lines.length ? lines.at(-1) + ' ' + word : word
    if (lines.length && fits(longer)) lines[lines.length - 1] = longer
    else if (lines.length === most) {
      lines[most - 1] = cut(longer)
      break
    } else lines.push(fits(word) ? word : cut(word))
  }
  return lines
}

function brush(ctx) {
  const set = (size, color, font, weight, style = '') => {
    ctx.font = `${style} ${weight} ${size}px ${font}`
    ctx.fillStyle = color
  }
  // Wraps to the page and returns where the next line goes.
  const text = (value, y, size, color = INK, { font = SANS, weight = 500, style, leading = 1.22, most = 9 } = {}) => {
    set(size, color, font, weight, style)
    for (const line of wrap(ctx, value, PAGE.width - MARGIN * 2, most)) {
      ctx.fillText(line, MARGIN, y)
      y += size * leading
    }
    return y
  }
  const rule = (y, color = RULE, height = 4) => {
    ctx.fillStyle = color
    ctx.fillRect(MARGIN, y, PAGE.width - MARGIN * 2, height)
  }
  return { text, rule, title: (value, y, size = 132) => text(value, y, size, INK, { font: SERIF, weight: 600, leading: .95 }) }
}

const paintings = {
  hello({ text, title, rule }) {
    title('Hi, I’m Azaan', 164)
    rule(372, RED, 7)
    const y = text('I’m a software engineer in Bellevue, WA.', 462, 60)
    text('I build developer tools, intelligent systems, and web apps.', y + 28, 52, SOFT)
  },
  facts({ text, title, rule }) {
    title('So far', 164)
    let y = 262
    for (const [name, detail] of inShort) {
      rule(y)
      y = text(name, y + 78, 56, RED, { weight: 700, most: 1 })
      y = text(detail, y + 2, 48, SOFT, { most: 2 }) + 2
    }
  },
  latest({ text, title, rule }) {
    title('Latest', 164)
    rule(214, RED, 7)
    let y = 300
    // Three lines each leaves space for both dates.
    for (const post of written.slice(0, 2)) {
      y = text(post.title, y, 58, INK, { weight: 600, most: 3 })
      y = text(formatPostDate(post.date), y + 8, 48, RED, { most: 1 }) + 6
      rule(y - 26)
      y += 58
    }
  },
  chapter({ text, title, rule }) {
    title('Blog', 164)
    rule(214, RED, 7)
    text('What I learned building this room and working with coding agents.', 312, 60)
    text(`${written.length} posts so far`, 700, 52, SOFT)
  },
}

function picture(name) {
  const canvas = document.createElement('canvas')
  canvas.width = PAGE.width
  canvas.height = PAGE.height
  const ctx = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return {
    map,
    paint() {
      ctx.fillStyle = PAPER
      ctx.fillRect(0, 0, PAGE.width, PAGE.height)
      paintings[name](brush(ctx))
      // The fold, where the two pages meet.
      const right = name === 'facts' || name === 'latest'
      const fold = ctx.createLinearGradient(right ? 0 : PAGE.width, 0, right ? 90 : PAGE.width - 90, 0)
      fold.addColorStop(0, '#7a553a66')
      fold.addColorStop(.3, '#7a553a22')
      fold.addColorStop(1, '#7a553a00')
      ctx.fillStyle = fold
      ctx.fillRect(0, 0, PAGE.width, PAGE.height)
      map.needsUpdate = true
    },
  }
}

// Critically damped, so a page never swings past flat.
function glide(state, goal, dt, instant) {
  if (state.x === goal && !state.v) return false
  const rate = 8.5
  if (!instant) {
    const steps = Math.max(1, Math.ceil(dt / .016))
    for (let i = 0; i < steps; i++) {
      state.v += (rate * rate * (goal - state.x) - 2 * rate * state.v) * dt / steps
      state.x += state.v * dt / steps
    }
  }
  if (instant || Math.abs(goal - state.x) < .002 && Math.abs(state.v) < .02) {
    state.x = goal
    state.v = 0
  }
  return true
}

export function createNotebook(parent, solid, { trim, milk }) {
  const root = new T.Group()
  root.position.set(X, Y, Z)
  root.rotation.y = turn
  parent.add(root)
  const pictures = []

  function slab(group, x, y, z, w, h, d, color) {
    const shape = new T.BoxGeometry(w, h, d).toNonIndexed()
    const tint = new T.Color(color)
    const colors = new Float32Array(shape.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    shape.setAttribute('color', new T.BufferAttribute(colors, 3))
    const mesh = new T.Mesh(shape, solid)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  // A page that faces up. `under` puts it on the underside of a leaf, to face up once turned.
  function print(group, name, x, y, w, d, under) {
    const side = new T.Group()
    side.position.set(x, y, 0)
    if (under) side.rotation.z = Math.PI
    const image = picture(name)
    pictures.push(image)
    const face = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: image.map }))
    face.rotation.x = -Math.PI / 2
    side.add(face)
    group.add(side)
    return face
  }

  const slide = new T.Group()
  root.add(slide)
  // The back cover and the pages on the right.
  slab(slide, W / 2 + .005, -.034, 0, W + .02, .01, D + .03, trim)
  slab(slide, W / 2, -.0155, 0, W, .027, D, milk)
  print(slide, 'latest', W / 2, -.0012, W, D)
  // The front cover, with the pages before this one. Half the paper is on each side, so the
  // open pages are level.
  const cover = new T.Group()
  slab(cover, W / 2 + .005, .034, 0, W + .02, .01, D + .03, trim)
  slab(cover, W / 2, .0155, 0, W, .027, D, milk)
  slab(cover, W / 2, .04, -D * .2, W * .6, .004, D * .13, milk)
  const inside = print(cover, 'hello', W / 2, .0012, W, D, true)
  slide.add(cover)
  const leaf = new T.Group()
  print(leaf, 'facts', W / 2, .0004, W, D)
  print(leaf, 'chapter', W / 2, -.0004, W, D, true)
  slide.add(leaf)
  const open = { x: 0, v: 0 }, turned = { x: 0, v: 0 }
  const goal = { open: 0, turned: 0 }
  let peeked = false
  const place = () => {
    slide.position.x = -(1 - open.x) * W / 2
    cover.rotation.z = open.x * Math.PI
    leaf.rotation.z = turned.x * Math.PI
    inside.visible = open.x > 0
  }
  place()
  return {
    paint() {
      for (const { paint } of pictures) paint()
    },
    // `page` is null for shut, or the collection it's open at.
    set(page) {
      goal.open = page ? 1 : 0
      goal.turned = page === 'blog' ? 1 : 0
    },
    // Lifts the shut cover a little, as its label is pointed at.
    peek(on) { peeked = on },
    step(dt, instant) {
      const cracked = peeked && !instant ? .17 : 0
      const moving = [glide(open, goal.open || cracked, dt, instant), glide(turned, goal.turned, dt, instant)].some(Boolean)
      if (moving) place()
      return moving
    },
  }
}
