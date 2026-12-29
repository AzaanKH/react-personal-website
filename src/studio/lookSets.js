import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Where the room is in each look (looks.js): what its shell is made of, and what stands
// around it. Furniture and everything that opens a card stay where they are, so the camera's
// views and the labels still fit.
//
// A set is { groups, colors, step? }. `groups` hang on parts of the room: on `left` and `back`
// so they leave with a wall that swings behind the camera, or on `outside`, which is only
// there while the whole room is in view. `colors` repaints the room's own palette. `squeeze`
// fits the set to a computer's wide view, by 0 to 1: its tallest parts get shorter, so the room can be bigger.

// Collects shapes by group and finish, so a set is a handful of draw calls.
function workshop() {
  const groups = {}
  const batches = new Map()
  let place = 'outside'
  const at = name => groups[name] ??= new T.Group()
  function add(shape, x, y, z, color, light = false) {
    if (shape.index) shape = shape.toNonIndexed()
    shape.translate(x, y, z)
    const tint = new T.Color(color)
    const colors = new Float32Array(shape.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    shape.setAttribute('color', new T.BufferAttribute(colors, 3))
    const key = place + (light ? ':light' : '')
    if (!batches.has(key)) batches.set(key, { place, light, shapes: [] })
    batches.get(key).shapes.push(shape)
  }
  return {
    on(name) { place = name },
    group: at,
    add,
    box(x, y, z, w, h, d, color, { r = 0, turn = 0, tip = 0, light } = {}) {
      const shape = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)
      add(shape.rotateZ(tip).rotateY(turn), x, y, z, color, light)
    },
    tube(x, y, z, top, bottom, h, color, { sides = 20, light } = {}) {
      add(new T.CylinderGeometry(top, bottom, h, sides), x, y, z, color, light)
    },
    ball(x, y, z, w, h, d, color, { light, fine = 14 } = {}) {
      add(new T.SphereGeometry(1, fine, Math.round(fine * .7)).scale(w, h, d), x, y, z, color, light)
    },
    // A round bar through the given points.
    bar(points, radius, color, { steps = 16, light } = {}) {
      const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
      add(new T.TubeGeometry(path, steps, radius, 7), 0, 0, 0, color, light)
    },
    // A painted surface laid just over one of the room's own.
    lay(shape, picture, place_) {
      const map = new T.CanvasTexture(picture)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 4
      const mesh = new T.Mesh(shape, new T.MeshStandardMaterial({ map, roughness: .9 }))
      mesh.receiveShadow = true
      at(place_).add(mesh)
    },
    finish(extra) {
      for (const { place, light, shapes } of batches.values()) {
        const mesh = new T.Mesh(mergeGeometries(shapes), light
          ? new T.MeshBasicMaterial({ vertexColors: true })
          : new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 }))
        mesh.castShadow = mesh.receiveShadow = !light
        at(place).add(mesh)
      }
      // One inside another comes and goes with it.
      return { groups: Object.fromEntries(Object.entries(groups).filter(([, { parent }]) => !parent)), ...extra }
    },
  }
}

function picture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  let seed = 4217
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  draw(c, rand)
  return canvas
}

// The room's inner surfaces (setup.js), a hair in front of what's there.
const floor = () => new T.PlaneGeometry(8.2, 6.45).rotateX(-Math.PI / 2).translate(.05, .021, .05)
const leftWall = () => new T.PlaneGeometry(6.4, 4.94).rotateY(Math.PI / 2).translate(-4.018, 2.72, .06)
const backWall = () => new T.PlaneGeometry(4.36, 4.94).translate(-1.78, 2.72, -3.088)

// Lettering always faces the camera. `size` is its type size in the room's units, `at` its
// place in the room; with `flat`, its place on the page instead: across, up and away from
// the middle.
const TYPE = 96
function lettering(text, { size, color, at, flat }) {
  const font = `700 ${TYPE}px "Space Grotesk", sans-serif`
  const probe = document.createElement('canvas').getContext('2d')
  probe.font = font
  const across = Math.ceil(probe.measureText(text).width) + 24, down = TYPE * 1.4
  const map = new T.CanvasTexture(picture(across, down, c => {
    c.font = font
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(text, across / 2, down / 2)
  }))
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mesh = new T.Mesh(new T.PlaneGeometry(size * across / TYPE, size * down / TYPE),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }))
  mesh.userData = { lettering: true, at: new T.Vector3(...(at ?? [0, 0, 0])), flat }
  return mesh
}

// The anime look's tree through the year, and what comes off it. `falls` is how much: from 0
// to 1. The classic room has no season and keeps the blossom.
const blossom = { leaves: ['#ffb9cf', '#ff9dbd', '#ffd6e2', '#f583ab'], falling: ['#ffb8d1', '#ffe0eb'], falls: .64 }
export const TREE = {
  original: blossom,
  spring: blossom,
  summer: { leaves: ['#6fae52', '#4f9447', '#93c763', '#3d7d43'], falling: ['#7dbb58', '#b4d878'], falls: .2 },
  fall: { leaves: ['#e2603a', '#c93f33', '#f2953f', '#a93233'], falling: ['#e8663a', '#f7ae4c'], falls: .5 },
  winter: { leaves: [], falling: ['#fff', '#fff'], falls: 0 },
}

// A street corner in a Japanese town, with a tree over the wall.
function anime(season) {
  const make = workshop()
  const { on, box, tube, ball, bar, lay } = make
  const timber = '#5d3a30', tile = '#3f4a78', tileLight = '#5a68a0'
  // Tatami: mats two to one, bound in green.
  lay(floor(), picture(1024, 806, (c, rand) => {
    const mats = [[0,0,2,1],[2,0,2,1],[4,0,1,2],[0,1,1,2],[1,1,2,1],[3,1,1,2],[1,2,2,1],[4,2,1,2],[0,3,2,1],[2,3,2,1]]
    for (const [x, y, w, h] of mats) {
      const [X, Y, W, H] = [x * 205, y * 202, w * 205, h * 202]
      c.fillStyle = ['#d3cf8d', '#c8c680', '#dad79b'][Math.floor(rand() * 3)]
      c.fillRect(X, Y, W, H)
      c.fillStyle = '#8f8f4e30'
      for (let i = 0; i < (w > h ? H : W); i += 7) w > h ? c.fillRect(X, Y + i, W, 2) : c.fillRect(X + i, Y, 2, H)
      c.fillStyle = '#3f5a44'
      if (w > h) for (const y of [Y, Y + H - 11]) c.fillRect(X, y, W, 11)
      else for (const x of [X, X + W - 11]) c.fillRect(x, Y, 11, H)
    }
  }), 'floor')
  // Timber frame, showing on the plaster.
  on('back')
  for (const x of [-3.9, .33]) box(x, 2.72, -3.05, .15, 4.9, .1, timber)
  box(-1.8, 4.78, -3.05, 4.3, .15, .1, timber)
  on('left')
  for (const z of [-3.02, 3.13]) box(-3.98, 2.72, z, .1, 4.9, .15, timber)
  box(-3.99, 3.12, .05, .1, .13, 6.2, timber)
  // Tiled roofs: along the two walls, and down the slope over the TV.
  function ridge(length, place) {
    for (let i = 0; i < length / .3; i++) place(i * .3 - length / 2 + .15, i % 2 ? tile : tileLight)
  }
  on('left')
  box(-4.18, 5.38, .03, .78, .14, 6.9, tile, { tip: .2 })
  ridge(6.9, (z, color) => bar([[-4.62, 5.37, z + .03], [-3.76, 5.55, z + .03]], .09, color, { steps: 2 }))
  bar([[-4.62, 5.52, -3.4], [-4.62, 5.52, 3.5]], .12, tile, { steps: 2 })
  on('back')
  ridge(4.4, (x, color) => bar([[x - 1.85, 5.37, -3.62], [x - 1.85, 5.55, -2.86]], .09, color, { steps: 2 }))
  bar([[-4.1, 5.52, -3.62], [.45, 5.52, -3.62]], .12, tile, { steps: 2 })
  for (let i = 0; i < 7; i++) {
    const z = -3.36 + i * .2
    bar([[.36, 5.33, z], [4.62, 3.72, z]], .1, i % 2 ? tile : tileLight, { steps: 2 })
  }
  // Lanterns under the eave.
  for (const [x, y] of [[1.15, 4.42], [2.25, 4.0], [3.35, 3.58]]) {
    bar([[x, y + .5, -2.16], [x, y + .2, -2.16]], .014, timber, { steps: 2 })
    ball(x, y, -2.14, .19, .24, .19, '#ff7a4d', { light: true })
    for (const side of [-1, 1]) tube(x, y + side * .23, -2.14, .1, .1, .05, '#2d2233')
  }
  // A tree, leaning in over the corner.
  on('left')
  tube(-5.05, 2.4, -2.1, .2, .36, 6, '#6d4650')
  bar([[-5.05, 4.8, -2.1], [-4.8, 5.4, -1.2], [-4.7, 5.35, .5]], .13, '#6d4650')
  const { leaves } = TREE[season] ?? blossom
  // Bare, it's all branches.
  if (!leaves.length) for (const [from, to, radius] of [
    [[-5.05, 5.1, -2.1], [-5.35, 6.5, -3.0], .085], [[-5.15, 5.5, -2.4], [-4.45, 6.55, -2.75], .05], [[-5.25, 5.95, -2.65], [-5.0, 6.75, -2.1], .04],
    [[-4.95, 5.1, -1.8], [-4.85, 6.6, -1.35], .07], [[-4.9, 5.75, -1.6], [-4.45, 6.4, -1.9], .038], [[-4.87, 6.05, -1.5], [-5.1, 6.75, -.85], .035],
    [[-4.78, 5.4, -1.0], [-4.6, 6.75, -.35], .065], [[-4.7, 6.0, -.75], [-4.95, 6.7, .05], .035], [[-4.66, 6.3, -.6], [-4.3, 6.8, -.85], .03],
    [[-4.72, 5.38, 0], [-4.6, 6.5, .6], .05], [[-4.66, 5.95, .3], [-4.85, 6.55, .15], .028], [[-4.7, 5.35, .5], [-4.55, 5.95, 1.45], .05],
  ]) {
    const [a, b] = [new T.Vector3(...from), new T.Vector3(...to)]
    const bend = a.clone().lerp(b, .5).add(new T.Vector3(0, radius * 1.6, radius * 1.2))
    bar([from, bend.toArray(), to], radius * .7, '#6d4650', { steps: 6 })
    ball(...from, radius, radius, radius, '#6d4650', { fine: 8 })
  }
  else for (const [x, y, z, w, h, count] of [[-4.9, 5.85, -2.5, 1.25, .62, 46], [-4.75, 5.6, -.7, .95, .42, 32], [-4.7, 5.42, .75, .62, .28, 18]]) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, up = 1 - 2 * (i + .5) / count, out = Math.sqrt(1 - up * up)
      const s = .15 + .13 * Math.abs(Math.sin(i * 5.1))
      ball(x + Math.cos(a) * out * w * .8, y + up * h, z + Math.sin(a) * out * w, s * 1.2, s, s * 1.2, leaves[(i * 3 + (up < -.2 ? 1 : 0)) % 4], { fine: 9 })
    }
  }
  // The corner itself.
  on('outside')
  box(.5, -.66, .42, 10.1, .36, 8.05, '#aaa5bd', { r: .06 })
  for (let i = 0; i < 9; i++) box(4.95, -.474, -3.1 + i * .82, 1.2, .012, .03, '#8d88a3')
  for (let i = 0; i < 10; i++) box(-3.9 + i * .95, -.474, 3.68, .03, .012, .62, '#8d88a3')
  box(.5, -.5, 4.24, 10.1, .1, .42, '#4c4d68')
  for (let i = 0; i < 7; i++) box(-3.7 + i * 1.4, -.443, 4.24, .7, .012, .1, '#f6f1e2')
  box(.5, -.44, 3.99, 10.1, .07, .1, '#d9d4e0')
  // A drinks machine against the side of the house.
  box(4.68, .58, .3, .7, 2.05, 1.25, '#e6493f', { r: .05 })
  box(5.035, .84, .3, .02, 1.24, 1.06, '#fff6dc', { light: true })
  const drinks = ['#2fa39a', '#ffb52e', '#f2628c', '#5578d8', '#8ac14b', '#ff7a45']
  for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) {
    tube(5.08, .5 + row * .4, -.12 + i * .21, .06, .06, .24, drinks[(row * 2 + i) % 6], { sides: 10 })
  }
  for (const y of [.33, .73, 1.13]) box(5.06, y, .3, .09, .03, 1.06, '#c23a34')
  box(5.04, -.1, .3, .02, .24, .7, '#3a2030')
  // Poles, wires and a corner mirror.
  const concrete = '#8f8ba0'
  tube(4.9, 3.1, -3.0, .1, .15, 7.2, concrete)
  for (const [y, w] of [[6.2, 1.7], [5.65, 1.3]]) {
    box(4.9, y, -3.0, w, .09, .09, '#6b6780')
    for (const side of [-1, -.4, .4, 1]) tube(4.9 + side * w * .45, y + .1, -3.0, .035, .05, .13, '#f4efe6', { sides: 8 })
  }
  tube(5.16, 4.8, -2.9, .2, .2, .66, '#a9a5b8')
  on('back')
  for (const [i, y] of [[-1, 6.32], [0, 6.32], [1, 5.77]]) {
    bar([[4.9 + i * .6, y, -3.02], [1.6, y - .62, -3.35 - i * .15], [-2.2, y - .3, -3.7 - i * .2]], .018, '#332c45')
  }
  on('outside')
  tube(-4.18, .66, 3.72, .045, .055, 2.3, '#f08a35', { sides: 10 })
  make.add(new T.CylinderGeometry(.44, .44, .1, 28).rotateX(Math.PI / 2).rotateY(.55), -4.18, 1.92, 3.74, '#f08a35')
  make.add(new T.CylinderGeometry(.35, .35, .12, 28).rotateX(Math.PI / 2).rotateY(.55), -4.18, 1.92, 3.76, '#cfe6f5')
  // Pots by the step.
  for (const [x, z, s, c] of [[4.72, 1.52, 1, '#4f9a62'], [4.78, 2.05, .8, '#7ab558'], [4.7, 2.5, 1.1, '#3f8a62']]) {
    tube(x, -.33, z, .17 * s, .13 * s, .28 * s, '#c4613f', { sides: 12 })
    for (let i = 0; i < 5; i++) ball(x + .1 * Math.cos(i * 2.4) * s, -.05 + .07 * (i % 3), z + .1 * Math.sin(i * 2.4) * s, .13 * s, .16 * s, .13 * s, c)
  }
  return make.finish({
    colors: {
      wall: '#efdfc2', plaster: '#f7e9cd', trim: timber, wood: '#c9a56a', accent: '#cf4a48', pop: '#ff9fb4', milk: '#fff3e0',
      ivory: '#f0d3a4', ash: '#d9b27f',
    },
  })
}

// Scales a group's height, from the height it stays joined at.
function shorten(group, by, from) {
  group.scale.y = by
  group.position.y = from * (1 - by)
}

// A treehouse.
function watercolour() {
  const make = workshop()
  const { on, box, tube, ball, bar, lay, group } = make
  const planks = (w, h, count, colors, upright) => picture(w, h, (c, rand) => {
    const long = upright ? h : w, wide = (upright ? w : h) / count
    for (let i = 0; i < count; i++) {
      const put = (from, size, inset, thick) => upright ? c.fillRect(i * wide + inset, from, thick, size) : c.fillRect(from, i * wide + inset, size, thick)
      c.fillStyle = colors[Math.floor(rand() * colors.length)]
      put(0, long, 0, wide)
      c.fillStyle = '#4a2c1c22'
      for (let j = 0; j < 5; j++) put(rand() * long * .6, long * (.2 + rand() * .3), wide * rand(), 3)
      c.fillStyle = '#4a2c1caa'
      put(0, long, 0, 5)
    }
  })
  lay(floor(), planks(1024, 806, 9, ['#c08a56', '#b27a49', '#cc9862'], false), 'floor')
  lay(backWall(), planks(900, 1020, 11, ['#d8ae78', '#cfa169', '#e2bc8a'], true), 'back')
  lay(leftWall(), planks(1200, 926, 15, ['#8fae83', '#83a378', '#9cb98e'], true), 'left')
  const bark = '#7a5540', dark = '#5f4030'
  const leaves = ['#5f9150', '#7fae5b', '#46794a', '#a0c069', '#d4c05a']
  function foliage(cx, cy, cz, rx, ry, rz, count, size) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, up = 1 - 2 * (i + .5) / count, out = Math.sqrt(1 - up * up)
      const s = size * (.75 + .45 * Math.abs(Math.sin(i * 4.3)))
      ball(cx + Math.cos(a) * out * rx, cy + up * ry, cz + Math.sin(a) * out * rz, s, s * .82, s, leaves[(i * 7 + (i % 3)) % 5], { fine: 10 })
    }
  }
  on('below')
  // The trunk, its roots of branches under the floor, and what grows between them.
  tube(.3, -2.6, .3, 1.5, 1.05, 4.2, bark, { sides: 18 })
  for (let i = 0; i < 9; i++) {
    const a = i * .7
    bar([[.3 + 1.42 * Math.cos(a), -.8, .3 + 1.42 * Math.sin(a)], [.3 + 1.24 * Math.cos(a + .08), -2.6, .3 + 1.24 * Math.sin(a + .08)], [.3 + 1.07 * Math.cos(a + .2), -4.6, .3 + 1.07 * Math.sin(a + .2)]], .1, dark, { steps: 8 })
  }
  for (const [x, z] of [[3.7, 2.8], [-3.7, 2.8], [3.7, -2.4], [.3, 3]]) bar([[.3, -3.3, .3], [x * .5, -1.9, z * .5], [x, -.45, z]], .2, bark)
  on('outside')
  foliage(3.9, -1.0, 2.9, 1.2, .5, .9, 22, .4)
  foliage(-3.8, -1.05, 2.9, 1.1, .5, .8, 20, .4)
  foliage(4.4, -.9, -1.4, .7, .5, 1.2, 14, .36)
  // A rope ladder.
  on('below')
  for (const x of [-1.75, -1.15]) bar([[x, .02, 3.36], [x, -.5, 3.5], [x + .06, -2.2, 3.52], [x - .03, -4.1, 3.5]], .03, '#d9bb86')
  for (let i = 0; i < 8; i++) box(-1.44, -.62 - i * .46, 3.51, .68, .065, .13, '#a8744a', { tip: Math.sin(i * 2) * .06 })
  bar([[2.7, -.1, 3.45], [2.7, -2.1, 3.5]], .02, '#d9bb86', { steps: 2 })
  on('outside')
  // A lantern on a bough, a bird box, and a bucket on a line.
  bar([[4.1, 3.5, -3.1], [5, 3.9, -2.8], [5.75, 3.7, -2.1]], .1, bark)
  foliage(5.3, 4.05, -2.6, .75, .36, .6, 16, .3)
  bar([[5.7, 3.7, -2.1], [5.7, 2.75, -2.1]], .016, dark, { steps: 2 })
  box(5.7, 2.5, -2.1, .3, .44, .3, '#ffd98a', { light: true })
  for (const y of [2.25, 2.76]) box(5.7, y, -2.1, .4, .07, .4, dark)
  box(4.42, 1.7, -2.65, .34, .5, .42, '#c86d4e')
  box(4.45, 2.02, -2.65, .5, .08, .56, dark)
  ball(4.6, 1.72, -2.65, .02, .08, .08, '#2f221c')
  on('bucket')
  tube(2.7, -2.32, 3.5, .24, .18, .42, '#6f93a3', { sides: 14 })
  // The crown, over both walls.
  on('left')
  tube(-4.9, 3, -2.6, .3, .5, 7, bark)
  bar([[-4.9, 4.6, -2.6], [-4.6, 5.8, -.6], [-4.2, 6, 1.9]], .22, bark)
  foliage(-4.55, 5.95, -.5, .75, .72, 3.3, 52, .52)
  on('back')
  bar([[-4.6, 5.2, -3.4], [-1.6, 5.9, -3.5], [1.4, 5.8, -3.4]], .2, bark)
  foliage(-1.4, 6.0, -3.35, 2.9, .72, .6, 44, .5)
  foliage(1.75, 5.2, -3.3, 1, .5, .5, 14, .4)
  group('outside').add(group('below'), group('bucket'))
  return make.finish({
    squeeze(amount) {
      shorten(group('below'), 1 - .5 * amount, -.45)
      group('bucket').position.y = .5 * amount * (2.1 - .45)
    },
    colors: {
      wall: '#8fae83', plaster: '#d8ae78', trim: '#7a5540', wood: '#c08a56', accent: '#4f7f5e', pop: '#dd7450', milk: '#f7ecd0',
      ivory: '#e9d3a6', ash: '#cbb083', walnut: '#6d4732',
    },
  })
}

// A keep, with a moat.
function pixel() {
  const make = workshop()
  const { on, box, tube, ball, lay, group } = make
  const stone = '#6d7697', shade = '#565d7e', pale = '#8c95b3'
  const blocks = (w, h, rows, across, colors, gap) => picture(w, h, (c, rand) => {
    c.fillStyle = gap
    c.fillRect(0, 0, w, h)
    const [bw, bh] = [w / across, h / rows]
    for (let y = 0; y < rows; y++) for (let x = -1; x <= across; x++) {
      c.fillStyle = colors[Math.floor(rand() * colors.length)]
      c.fillRect((x + (y % 2) / 2) * bw + 5, y * bh + 5, bw - 10, bh - 10)
      c.fillStyle = '#ffffff24'
      c.fillRect((x + (y % 2) / 2) * bw + 5, y * bh + 5, bw - 10, 8)
    }
  })
  lay(backWall(), blocks(880, 1000, 11, 6, [stone, '#747da0', '#646c8d'], '#434966'), 'back')
  lay(leftWall(), blocks(1280, 1000, 11, 9, [shade, '#5d6588', '#4f5676'], '#363b56'), 'left')
  lay(floor(), blocks(1230, 968, 7, 8, ['#a08d86', '#93807c', '#ab9a90'], '#5e4f58'), 'floor')
  // Battlements.
  on('left')
  for (let i = 0; i < 6; i++) box(-4.14, 5.55, -2.0 + i * 1.02, .42, .6, .56, i % 2 ? stone : pale)
  on('back')
  for (let i = 0; i < 4; i++) box(-3.05 + i * 1.02, 5.55, -3.2, .56, .6, .42, i % 2 ? stone : pale)
  for (let i = 0; i < 4; i++) box(1.05 + i * .95, 5.2 - i * .36, -2.75, .52, .46, 1.12, i % 2 ? stone : pale)
  // The corner tower and its flag.
  on('left')
  tube(-4.35, 2.7, -3.4, .86, .92, 6.6, stone, { sides: 8 })
  tube(-4.35, 6.05, -3.4, 1.05, .93, .44, pale, { sides: 8 })
  on('tip')
  tube(-4.35, 6.82, -3.4, .03, 1.1, 1.15, '#a83a55', { sides: 8 })
  on('left')
  for (const [a, y] of [[.4, 5.5], [1.2, 5.5]]) box(-4.35 + .84 * Math.sin(a), y, -3.4 + .84 * Math.cos(a), .2, .46, .2, '#ffd35c', { turn: a, light: true })
  // Banners and torches inside.
  on('back')
  for (const x of [-3.42, .08]) {
    box(x, 3.62, -3.0, .1, .5, .1, '#6b3f2c')
    box(x, 3.84, -2.98, .2, .1, .2, '#3a3148')
  }
  on('left')
  box(-3.96, 1.8, -2.62, .04, 1.9, .62, '#a83a55')
  box(-3.94, 1.9, -2.62, .04, .3, .3, '#ffd35c', { turn: 0 })
  // Rock, moat and bridge.
  on('outside')
  box(0, -.78, 0, 9.3, .62, 7.4, shade)
  box(0, -1.05, 0, 10.2, .34, 8.5, '#2f7fae')
  box(0, -1.42, 0, 10.6, .5, 8.9, '#8a6a4e')
  box(0, -1.9, 0, 9.6, .55, 7.9, '#6d4f42')
  on('rock')
  box(.3, -2.35, .2, 7.6, .5, 6, '#553c3a')
  box(.4, -2.8, .2, 5.6, .5, 4.3, '#42303a')
  on('outside')
  for (const [x, z, w, d] of [[0, 4.35, 10.6, .2], [5.2, 0, .2, 8.9]]) box(x, -1.02, z, w, .5, d, '#79a84f')
  for (let i = 0; i < 6; i++) box(-1.95 + i * .34, -.62, 3.95, .3, .12, 1.2, i % 2 ? '#a06a42' : '#8d5a38')
  for (const [x, z, s] of [[2.2, 3.98, .24], [2.85, 4.05, .17], [4.88, -1.4, .2], [-3.6, 4.0, .22]]) {
    tube(x, -.86, z, s, s, .05, '#5fa24e', { sides: 9 })
    ball(x + .05, -.78, z, s * .3, s * .3, s * .3, '#f2b8cc', { fine: 8 })
  }
  // A chest by the bridge, and bushes on the bank.
  box(.6, -.2, 3.52, .72, .4, .34, '#8d5a38')
  box(.6, .05, 3.5, .74, .16, .38, '#a06a42')
  box(.6, .04, 3.7, .16, .2, .05, '#ffd35c', { light: true })
  for (const [x, z, s] of [[5.1, 3.2, .34], [5.15, -3, .4], [-4.7, 4.3, .34], [4.1, 4.32, .28]]) box(x, -.72 + s * .3, z, s * 1.5, s * 1.3, s * 1.3, '#4f8a4a')
  // What moves: flames, light on the water, the flag and a coin. Two frames of each.
  const frames = [new T.Group(), new T.Group()]
  frames.forEach((frame, n) => {
    const part = workshop()
    for (const x of [-3.42, .08]) {
      part.box(x, 4.03, -2.98, .2, .3, .2, '#f07a4f', { light: true })
      part.box(x + (n ? .04 : -.04), 4.22, -2.98, .12, .26, .12, '#ffd35c', { light: true })
    }
    for (let i = 0; i < 26; i++) {
      const front = i % 5 < 3
      const along = ((i * 2.37 + n * .55) % 9) - 4.5
      const out = .3 * ((i * .37) % 1)
      part.box(front ? along : 4.8 + out, -.87, front ? 3.82 + out : along * .85, front ? .5 : .07, .03, front ? .07 : .5, i % 3 ? '#79bdd4' : '#c3e8ea', { light: true })
    }
    part.box(.6, .62 + n * .12, 3.52, .3, .34, .07, '#ffd35c', { light: true, turn: n ? .5 : 1.3 })
    for (const place of Object.values(part.finish({}).groups)) frame.add(place)
  })
  group('outside').add(...frames)
  const flag = workshop()
  flag.box(0, 0, 0, .05, 1, .05, '#3a3148')
  flag.box(.36, .3, 0, .68, .36, .04, '#ffd35c')
  const pole = flag.finish({}).groups.outside
  pole.position.set(-4.35, 7.7, -3.4)
  group('tip').add(pole)
  group('left').add(group('tip'))
  group('outside').add(group('rock'))
  return make.finish({
    squeeze(amount) {
      shorten(group('tip'), 1 - .4 * amount, 6.27)
      group('rock').visible = amount < .5
    },
    step(time) {
      const n = Math.floor(time * 4) % 2
      frames.forEach((frame, i) => { frame.visible = i === n })
      pole.rotation.y = n ? .25 : -.2
    },
    colors: {
      wall: shade, plaster: stone, trim: '#434966', wood: '#93807c', accent: '#8a2f4c', pop: '#e0a03a', milk: '#ffd35c',
      ivory: '#b98352', ash: '#8f6240', walnut: '#5a3527',
    },
  })
}

// Sheet furniture for the exploded drawing: title block, sizes and guides.
function blueprint() {
  const make = workshop()
  const { on, box, group } = make
  on('outside')
  const white = '#ffffff'
  // Where the plinth's sizes are measured.
  box(0, -1.25, 3.85, 8.54, .025, .025, white, { light: true })
  box(4.8, -1.25, 0, .025, .025, 6.66, white, { light: true })
  for (const x of [-4.27, 4.27]) box(x, -1.25, 3.78, .025, .025, .55, white, { light: true })
  for (const z of [-3.33, 3.33]) box(4.73, -1.25, z, .55, .025, .025, white, { light: true })
  // Dashes from each part down to where it belongs.
  function guide(x, z, from, to) {
    for (let y = from; y < to; y += .22) box(x, y, z, .022, .12, .022, white, { light: true })
  }
  for (const [x, z] of [[-3.69, -.6], [.17, -.6]]) guide(x, z, -.8, 1.0)
  guide(1.94, 1.18, -.8, 1.1)
  guide(-1.27, 1.35, -.8, .2)
  const depth = lettering('3.4 m', { color: white, size: .52, at: [5.4, -1.62, .6] })
  // The title sits in the box the shader rules for it.
  group('outside').add(
    lettering('4.3 m', { color: white, size: .52, at: [-.6, -1.68, 4.25] }),
    depth,
    lettering('Azaan’s room', { color: white, size: .58, flat: [4.62, 5.67, -9] }),
    lettering('Scale 1:50', { color: white, size: .44, flat: [4.62, 4.94, -9] }),
  )
  return make.finish({
    // Up along its edge, clear of the room's buttons.
    squeeze(amount) { depth.userData.at.z = .6 - 2.3 * amount },
    colors: {},
  })
}

export const sets = { anime, watercolour, pixel, blueprint }
