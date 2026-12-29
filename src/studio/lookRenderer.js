import * as T from 'three'
import { disposeMeshes } from './shelfArt'
import { sets, TREE } from './lookSets'
import { inkFragment, inkVertex, pixelScreen, screenVertex, shaders } from './lookShaders'

// Draws the room in one of its looks (looks.js). Clay goes straight to the canvas, as the
// room always has. The others put the room somewhere else (lookSets.js), draw it twice off
// screen, once lit and once for its line work, and combine the two over a backdrop
// (lookShaders.js). Changing look keeps the room, so it's immediate.

// How far back to stand, so there's space around the room, and how much lower to look.
const STAGE = {
  anime: { fit: .8, drop: -.05, broad: { fit: .785, drop: -.36 } },
  watercolour: { fit: .74, drop: .1, broad: { fit: .75, drop: -.4 } },
  pixel: { fit: .715, drop: -.5, broad: { fit: .688, drop: -.3 } },
  blueprint: { fit: .74, drop: 0, broad: { fit: .755, drop: 0 } },
}
// Looks that move a little at rest, in frames a second. Few on purpose: it's how each is
// drawn (anime on threes, games in two frames), and it leaves the machine alone.
const LIVELY = { anime: 12, pixel: 4 }

// The blueprint's sheet, from its middle to its corner.
const SHEET = [7, 6.4]
// Where the blueprint pulls the room's parts to: x, y, z.
const APART = {
  left: [-1.15, .15, 0], back: [0, .35, -1.15], desk: [0, .75, .35], media: [.55, -.25, .75], chair: [0, .5, 1.5],
  ottoman: [0, 1.15, 0], book: [0, 1.95, 0], foreground: [.75, .55, .5], base: [0, -.8, 0], shelves: [1.15, -.75, .3],
}
// The labels over the whole room, and the part each belongs to.
const PARTS = { notebook: ['book'], window: ['left'], shelf: ['left', 'shelves'], desk: ['desk'], screen: ['media'], 'screen-start-sit': ['back'], 'screen-paxos': ['back'] }
const partsOf = id => PARTS[id] ?? (id.startsWith('screen-') ? ['desk'] : [])

// The pixel look's colours: ramps for ink, wood, brick, gold, cream, teal, leaf, sea and dusk.
const PALETTE = [
  '#15101f', '#2a1f33', '#43324a', '#66506a', '#8f7a8c', '#bcaab0',
  '#3a1d22', '#5e2f2a', '#874a35', '#b06a43', '#d2915a', '#ecbb82',
  '#6d1f33', '#a12f3a', '#d24a3d', '#f07a4f', '#ffb07a',
  '#c47a1e', '#f2a52b', '#ffd35c', '#fff0ae', '#fff8e6', '#e6d3bb',
  '#24555c', '#3f8785', '#6cb3a6', '#a5d6c4', '#b5562f', '#e8965a',
  '#1c3a36', '#2f6147', '#55904c', '#93bd55', '#cfe07e',
  '#1e2b52', '#2f5385', '#4687b4', '#79bdd4', '#c3e8ea',
  '#4b3577', '#8156a8', '#c587c6', '#f2b8cc',
]

// Oklab, matching even() in the shader.
function even(hex) {
  const { r, g, b } = new T.Color(hex)
  const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b)
  const m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b)
  const s = Math.cbrt(.0883 * r + .2817 * g + .63 * b)
  return new T.Vector3(.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s)
}

// Light falls in three steps on the anime look's surfaces.
function bands() {
  const steps = new Uint8Array(32).map((_, i) => i < 17 ? 0 : i < 22 ? 150 : 255)
  const map = new T.DataTexture(steps, 32, 1, T.RedFormat)
  map.needsUpdate = true
  return map
}

// Sunlight through the four high windows, down to the floor.
function sunbeams() {
  const points = [], fade = []
  const [top, bottom, reach, drift] = [4.85, 3.4, 3.6, .75]
  for (const [from, to] of [[-2.7, -1.05], [-.82, .86], [1.1, 2.73]]) {
    for (const [y, strength] of [[top, .5], [bottom + .35, 1]]) {
      const x = -3.75, fall = y - .13
      const across = fall * reach / top
      const corner = {
        a: [x, y, from], b: [x, y, to],
        c: [x + across, .13, to + drift], d: [x + across, .13, from + drift],
      }
      for (const key of ['a', 'c', 'b', 'a', 'd', 'c']) {
        points.push(...corner[key])
        fade.push(...Array(3).fill('ab'.includes(key) ? strength : 0))
      }
    }
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  shape.setAttribute('color', new T.Float32BufferAttribute(fade, 3))
  const beams = new T.Mesh(shape, new T.MeshBasicMaterial({
    color: '#94743f', vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide,
    // Adds light without adding to what the room covers, so none shows against the sky.
    blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
  }))
  beams.visible = false
  return beams
}

export function createLooks(renderer, { scene, left, back, lights, palette, solid, parts }, season) {
  let look = 'clay'
  let meshes = [] // { mesh, paint, ink } for every mesh in the room
  let kit // what the drawn looks share, made for the first one
  const materials = {}
  const toons = new Map() // clay material -> its toon version
  const prints = new Map() // lettering's material -> the one that cuts its outline
  const built = {} // each look's set, once shown
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  // When the look on show was first drawn, and whether it has finished arriving. Its shaders
  // are compiled for the first frame, which can take a phone longer than the arrival does.
  let arrived = 0
  let settled = true
  let moving = true
  let [clock, pace, last] = [0, 1, 0] // what moves runs on its own clock, which can slow to a stop
  let scenic = false // whether the surroundings, which are all that moves, are in view
  const parked = Object.entries(parts).map(([id, part]) => ({ id, part, at: part.position.clone() }))
  const [across, up, away, spot] = Array.from({ length: 4 }, () => new T.Vector3())

  function build() {
    const size = new T.Vector2(1, 1)
    // A few phones can't draw to half floats. Bytes show faint bands in the dark, and no more.
    const half = ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].some(name => renderer.extensions.has(name))
    const gl = renderer.getContext()
    const [most = 0] = gl.getInternalformatParameter(gl.RENDERBUFFER, half ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES) ?? []
    const target = mipmaps => new T.WebGLRenderTarget(1, 1, {
      type: half ? T.HalfFloatType : T.UnsignedByteType, samples: Math.min(4, most), generateMipmaps: mipmaps,
      minFilter: mipmaps ? T.LinearMipmapLinearFilter : T.LinearFilter, depthBuffer: true,
    })
    const lit = target(true), ink = target(false)
    // The pixel look's squares, one pixel each.
    const squares = new T.WebGLRenderTarget(1, 1, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false })
    const inked = content => new T.ShaderMaterial({ vertexShader: inkVertex, fragmentShader: inkFragment, uniforms: { content: { value: content } } })
    const page = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)))
    page.frustumCulled = false
    const beams = sunbeams()
    left.add(beams)
    const { falling: [leaf, leafTo], falls } = TREE[season] ?? TREE.original
    kit = {
      half, lit, ink, squares, page, beams, size, gradient: bands(),
      solid: inked(0), content: inked(1), hidden: new T.MeshBasicMaterial({ visible: false }),
      camera: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      uniforms: {
        tColor: { value: lit.texture }, tInk: { value: ink.texture }, squares: { value: squares.texture }, size: { value: size },
        dpr: { value: 1 }, weight: { value: 1 }, night: { value: 0 }, near: { value: 0 }, block: { value: 4 },
        weather: { value: new T.Vector4() }, spread: { value: 1 }, settle: { value: 1 }, broad: { value: 0 }, corner: { value: new T.Vector2() }, falls_: { value: falls },
        leaf: { value: new T.Color().setStyle(leaf, T.LinearSRGBColorSpace) }, leafTo: { value: new T.Color().setStyle(leafTo, T.LinearSRGBColorSpace) }, time: { value: 0 }, middle: { value: new T.Vector2() }, unit: { value: 60 },
        palette: { value: PALETTE.map(hex => new T.Color().setStyle(hex, T.LinearSRGBColorSpace)) },
        evenPalette: { value: PALETTE.map(even) },
      },
    }
  }
  function material(id = look, fragmentShader = shaders[id]) {
    return materials[id] ??= new T.ShaderMaterial({
      vertexShader: screenVertex, fragmentShader, uniforms: kit.uniforms,
      defines: { PALETTE: PALETTE.length, NOTHING: kit.half ? '.9' : '.04' }, blending: T.NoBlending, depthTest: false, depthWrite: false,
    })
  }
  function toon(clay) {
    if (!toons.has(clay)) {
      const { color, map, vertexColors, side } = clay
      toons.set(clay, new T.MeshToonMaterial({ color, map, vertexColors, side, gradientMap: kit.gradient }))
    }
    return toons.get(clay)
  }
  function printed(clay) {
    if (!prints.has(clay)) {
      prints.set(clay, new T.ShaderMaterial({
        vertexShader: inkVertex, fragmentShader: inkFragment, defines: { LETTERING: 1 },
        uniforms: { content: { value: 0 }, print: { value: clay.map } },
      }))
    }
    return prints.get(clay)
  }
  const homes = { left, back }
  function furnish(shown) {
    for (const [id, { groups }] of Object.entries(built)) {
      for (const [place, group] of Object.entries(groups)) {
        if (id === shown) (homes[place] ?? scene).add(group)
        else group.removeFromParent()
      }
    }
  }
  // The room's own shapes carry their colours, so each look keeps a repainted copy of them.
  const own = 'wall plaster trim wood ink accent pop milk'.split(' ')
  const repainted = new Map()
  function repaint() {
    const colors = built[look]?.colors ?? {}
    const swap = new Map()
    const key = (r, g, b) => [r, g, b].map(v => Math.round(v * 4000)).join()
    const add = (from, to) => {
      const { r, g, b } = new T.Color(from)
      if (!swap.has(key(r, g, b))) swap.set(key(r, g, b), new T.Color(to))
    }
    own.forEach((name, i) => {
      if (!colors[name]) return
      add(palette[i], colors[name])
      if (name === 'wood') add(new T.Color(palette[i]).multiplyScalar(.91), new T.Color(colors.wood).multiplyScalar(.88))
    })
    for (const [name, hex] of [['ivory', '#fff4dc'], ['ash', '#e1d1bf'], ['walnut', '#754536']]) if (colors[name]) add(hex, colors[name])
    scene.traverse(mesh => {
      const { geometry } = mesh
      if ((mesh.material !== solid && mesh.material !== toons.get(solid)) || !geometry) return
      if (!repainted.has(geometry)) repainted.set(geometry, { clay: geometry.attributes.color })
      const copies = repainted.get(geometry)
      if (!copies[look]) {
        const painted = copies[look] = copies.clay.clone()
        const { array } = painted
        for (let i = 0; i < array.length; i += 3) swap.get(key(array[i], array[i + 1], array[i + 2]))?.toArray(array, i)
      }
      geometry.setAttribute('color', copies[look])
    })
  }
  // Snow lies on whatever around the room faces up, and rain darkens it.
  function coat(weather) {
    const at = new T.Color(), white = new T.Color(look === 'pixel' ? '#dcf0f4' : '#f3f7ff'), ice = new T.Color('#bfe3ee')
    for (const group of Object.values(built[look]?.groups ?? {})) group.traverse(({ geometry, material }) => {
      if (!material?.isMeshStandardMaterial && !material?.isMeshToonMaterial || !material.vertexColors) return
      if (geometry.userData.weather === weather) return
      geometry.userData.weather = weather
      const { color, normal } = geometry.attributes
      const dry = geometry.userData.dry ??= color.array.slice()
      color.array.set(dry)
      if (weather === 'snow' || weather === 'rain') for (let i = 0; i < normal.count; i++) {
        at.fromArray(dry, i * 3)
        if (normal.getY(i) < .5) {
          // Frost on the sides of anything green.
          if (weather === 'snow' && at.g > at.r * 1.5 && at.g > at.b * 1.5) at.lerp(white, .3).toArray(color.array, i * 3)
          continue
        }
        if (weather === 'rain') at.multiplyScalar(.74)
        // Water freezes instead: it's the one colour that is mostly blue and green.
        else at.copy(at.b > at.r * 4 ? ice : white)
        at.toArray(color.array, i * 3)
      }
      color.needsUpdate = true
    })
  }
  // The shelf's models arrive late, so this runs again for each (camera.js).
  function dress() {
    if (!kit) return
    const clays = new Map(meshes.map(({ mesh, clay }) => [mesh, clay]))
    meshes = []
    scene.traverse(mesh => {
      if (!mesh.isMesh) return
      const clay = clays.get(mesh) ?? mesh.material
      const paint = look === 'anime' && clay.isMeshStandardMaterial ? toon(clay) : clay
      mesh.material = paint
      meshes.push({
        mesh, clay, paint,
        // Contact shadows and sunbeams have no outline.
        ink: mesh.userData.lettering ? printed(clay) : clay.transparent ? kit.hidden : clay.isMeshBasicMaterial && clay.map ? kit.content : kit.solid,
      })
    })
  }

  // Moves the surroundings' clock on to now, and returns its time.
  function tick(now) {
    const passed = Math.min(.25, (now - last) / 1000)
    last = now
    pace = T.MathUtils.clamp(pace + (moving ? passed : -passed) / .7, 0, 1)
    clock += passed * pace
    return kit.uniforms.time.value = still.matches ? 0 : Math.floor(clock * 12) / 12
  }
  // Combines the room's two drawings over the backdrop, on the canvas.
  function combine() {
    const { page, camera } = kit
    renderer.setRenderTarget(null)
    page.material = look === 'pixel' ? material('screen', pixelScreen) : material()
    renderer.render(page, camera)
  }

  function wear(id) {
    look = id
    if (look !== 'clay' && !kit) build()
    if (look !== 'clay') built[look] ??= sets[look](season)
    furnish(look)
    dress()
    repaint()
  }
  // Compiles what a look is drawn with, while the one on show stays. Off screen even the room's
  // own materials need programs of their own, so the first look has a dozen to wait for.
  const warmed = {}
  function compile(id, camera) {
    const [before, programs] = [look, new Set()]
    const add = (target, content, view) => {
      renderer.setRenderTarget(target)
      for (const material of renderer.compile(content, view)) programs.add(renderer.properties.get(material).currentProgram)
    }
    wear(id)
    add(kit.lit, scene, camera)
    for (const { mesh, ink } of meshes) mesh.material = ink
    add(kit.ink, scene, camera)
    for (const { mesh, paint } of meshes) mesh.material = paint
    kit.page.material = material()
    add(id === 'pixel' ? kit.squares : null, kit.page, kit.camera)
    if (id === 'pixel') {
      kit.page.material = material('screen', pixelScreen)
      add(null, kit.page, kit.camera)
    }
    renderer.setRenderTarget(null)
    wear(before)
    return new Promise(resolve => {
      // Neither true nor false once the context is lost.
      const check = () => [...programs].every(program => program?.isReady() !== false) ? resolve() : setTimeout(check, 10)
      check()
    })
  }

  let pulled = 0
  function place(amount) {
    if (amount === pulled) return
    pulled = amount
    for (const { id, part, at } of parked) {
      const [x, y, z] = APART[id]
      part.position.set(at.x + x * amount, at.y + y * amount, at.z + z * amount)
    }
  }
  return {
    dress,
    // Resolves once a look can be drawn without waiting for its shaders.
    warm: (id, camera) => warmed[id] ??= id === 'clay' || id === look ? Promise.resolve() : compile(id, camera),
    set(id) {
      if (id === look) return
      arrived = 0
      settled = false
      wear(id)
      if (look !== 'clay') return
      place(0)
      // These are large, and clay doesn't use them. Drawing to one again makes it anew.
      for (const part of ['lit', 'ink', 'squares']) kit[part].dispose()
    },
    // How much smaller the whole room is drawn, and how much lower the camera looks.
    // `broad`, from 0 to 1, is how much of a computer's lower view it has (draw in camera.js).
    stage(broad) {
      const { fit, drop, broad: to } = STAGE[look] ?? { fit: 1, drop: 0 }
      return to ? { fit: T.MathUtils.lerp(fit, to.fit, broad), drop: T.MathUtils.lerp(drop, to.drop, broad) } : { fit, drop }
    },
    // Fits the scenery to that view. Before the shadows are checked, as it changes what casts them.
    squeeze(broad) { built[look]?.squeeze?.(broad) },
    get scenic() { return scenic },
    // Frames a second it wants at rest. While a look arrives it wants them all.
    get lively() {
      if (look === 'clay' || still.matches) return 0
      if (!settled) return 60
      return moving || pace > 0 ? LIVELY[look] ?? 0 : 0
    },
    move(on) { moving = on },
    // Stops it at once. Otherwise a stop cut short would go on with the next thing drawn.
    halt() { pace = 0 },
    // Moves a label with its part of the exploded drawing.
    shift(id, point) {
      if (look !== 'blueprint') return
      for (const part of partsOf(id)) {
        // The bookcase is turned a quarter, inside the left wall.
        const [x, y, z] = APART[part]
        point.x += x * pulled
        point.y += y * pulled
        point.z += z * pulled
      }
    },
    // After the room's own lighting for the time of day (model.js illuminate).
    light(night, weather) {
      if (!kit) return
      const { uniforms } = kit
      uniforms.night.value = night ? 1 : 0
      uniforms.weather.value.set(weather === 'rain' ? 1 : 0, weather === 'snow' ? 1 : 0, weather === 'mist' ? 1 : 0, weather === 'clear' ? 0 : 1)
      coat(weather)
      kit.beams.visible = look === 'anime' && !night && weather === 'clear'
      if (look !== 'anime') return
      const { sky, sun, lamp, fill } = lights
      const gray = !night && weather !== 'clear'
      sky.color.set(night ? '#7f9bff' : gray ? '#c9d6ee' : '#cfd0ff')
      sky.groundColor.set(night ? '#7d5fb8' : gray ? '#d3b9c4' : '#ffb7a8')
      sky.intensity = night ? 1.15 : 1.45
      sun.color.set(night ? '#a9b6ff' : gray ? '#eaeaf6' : '#ffd9a0')
      sun.intensity = night ? .8 : gray ? 1.05 : 1.75
      lamp.intensity *= night ? .7 : .4
      fill.intensity *= night ? .55 : .3
    },
    // Moves the surroundings over the room as render() last drew it, which is most of the
    // work. False if the look has to draw it all: it's still arriving, or its set moves too.
    breathe() {
      if (!settled || built[look].step) return false
      tick(performance.now())
      combine()
      return true
    },
    // `width` is the canvas's in CSS pixels, `near` goes from 0 to 1 into a close-up, and
    // `inside` from 0 to 1 into the room.
    render(camera, width, near, inside, broad) {
      if (look === 'clay') return renderer.render(scene, camera)
      const { lit, ink, squares, page, size, uniforms } = kit
      renderer.getDrawingBufferSize(size)
      if (lit.width !== size.x || lit.height !== size.y) {
        lit.setSize(size.x, size.y)
        ink.setSize(size.x, size.y)
      }
      uniforms.dpr.value = size.x / width
      uniforms.weight.value = T.MathUtils.clamp(size.x / 900, 1, 1.9)
      uniforms.block.value = Math.max(2, Math.round(size.x / 330))
      uniforms.near.value = near
      const now = performance.now()
      const time = tick(now)
      const t = still.matches ? 1 : arrived ? Math.min(1, (now - arrived) / 1200) : 0
      settled = t === 1
      const settle = 1 - (1 - t) ** 3
      const spread = (1 - near) * (1 - inside)
      uniforms.settle.value = settle
      uniforms.spread.value = spread
      scenic = spread > 0
      // The middle of the room on the canvas, and the size of one of its units there.
      camera.updateMatrixWorld()
      camera.matrixWorld.extractBasis(across, up, away)
      spot.set(0, 2.29, 0).project(camera)
      uniforms.middle.value.set((spot.x + 1) * size.x / 2, (spot.y + 1) * size.y / 2)
      uniforms.unit.value = camera.isOrthographicCamera ? size.y * camera.zoom / (camera.top - camera.bottom) : size.y / 12
      // A computer's sheet is wider and less tall, as far as there's space: turned, the room comes nearer.
      const { corner: { value: corner }, middle: { value: middle }, unit: { value: unit } } = uniforms
      corner.set(
        T.MathUtils.lerp(SHEET[0], Math.min(7.6, Math.min(middle.x, size.x - middle.x) / unit - .15), broad),
        T.MathUtils.lerp(SHEET[1], Math.min(5.55, Math.min(middle.y, size.y - middle.y) / unit - .1), broad),
      )
      place(look === 'blueprint' ? spread * settle : 0)
      const { groups, step } = built[look]
      step?.(time)
      uniforms.broad.value = broad
      groups.outside.visible = spread > .45 && (look !== 'blueprint' || pulled > .92)
      for (const mesh of groups.outside.children) {
        const { lettering, at, flat } = mesh.userData
        if (!lettering) continue
        mesh.quaternion.copy(camera.quaternion)
        mesh.position.copy(at)
        if (flat) mesh.position.set(0, 2.29, 0).addScaledVector(across, flat[0] + corner.x - SHEET[0]).addScaledVector(up, flat[1] + corner.y - SHEET[1]).addScaledVector(away, flat[2])
      }
      renderer.setRenderTarget(lit)
      renderer.render(scene, camera)
      for (const { mesh, ink } of meshes) mesh.material = ink
      renderer.setRenderTarget(ink)
      renderer.render(scene, camera)
      for (const { mesh, paint } of meshes) mesh.material = paint
      if (look === 'pixel') {
        const block = uniforms.block.value
        squares.setSize(Math.ceil(size.x / block), Math.ceil(size.y / block))
        renderer.setRenderTarget(squares)
        page.material = material()
        renderer.render(page, kit.camera)
      }
      combine()
      arrived ||= performance.now()
    },
    dispose() {
      // The room disposes the materials its meshes wear, so give it back its own.
      for (const { mesh, clay } of meshes) mesh.material = clay
      for (const extra of [...toons.values(), ...prints.values(), ...Object.values(materials)]) extra.dispose()
      for (const { groups } of Object.values(built)) for (const group of Object.values(groups)) if (!group.parent) disposeMeshes(group)
      if (!kit) return
      for (const part of ['lit', 'ink', 'squares', 'gradient', 'solid', 'content', 'hidden']) kit[part].dispose()
      kit.page.geometry.dispose()
    },
  }
}
