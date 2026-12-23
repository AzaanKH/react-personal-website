import { plushSets, shelfOrigin } from './shelfLayout'
import { OBJECTS } from '../data/room'
import { minionDuo, plushies } from './minions'
import { headset } from './headset'
import { buildSetup } from './setup'
import { studios } from './studioDecor'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from './art'
import { projectScreen } from './projectScreen'
import { macbook } from './macbook'
import { draftDemo } from './draftDemo'
import { projectDemo } from './projectDemos'
import { seasonDrive } from './seasonDrive'

export function buildRoom(season) {
  const studio = season !== 'original'
  const palette = studios[season]
  const [,, trim, wood, ink, accent, pop, milk] = palette
  const scene = new T.Scene()
  const floor = new T.Group()
  const left = new T.Group()
  const back = new T.Group()
  const ottoman = new T.Group()
  const book = new T.Group()
  const chair = new T.Group()
  scene.add(floor, left, back, ottoman, book, chair)
  const desk = new T.Group()
  const media = new T.Group()
  const foreground = new T.Group()
  const ornaments = new T.Group()
  foreground.add(ornaments)
  scene.add(desk, media, foreground)
  let group = scene

  // Batch the many tiny props by wall so the camera can hide a wall when it
  // swings behind it. Textures and transparent contact shadows stay separate.
  const batches = new Map()
  const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: .84 })
  const luminous = new T.MeshBasicMaterial({ vertexColors: true })
  const textures = new Map()
  function texture(name) {
    if (!textures.has(name)) {
      const map = new T.CanvasTexture(paint(name))
      map.colorSpace = T.SRGBColorSpace
      textures.set(name, map)
    }
    return textures.get(name)
  }
  function add(shape, x, y, z, color, angle = 0, light = false) {
    if (shape.index) shape = shape.toNonIndexed()
    shape.rotateY(angle)
    shape.translate(x, y, z)
    if (!batches.has(group)) batches.set(group, { solids: [], lights: [] })
    const batch = batches.get(group)
    const tint = new T.Color(color)
    const colors = new Float32Array(shape.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i)
    shape.setAttribute('color', new T.BufferAttribute(colors, 3))
    ;(light ? batch.lights : batch.solids).push(shape)
  }
  function box(x,y,z,w,h,d,color, radius = 0, angle = 0, light = false) {
    const shape = radius
      ? new RoundedBoxGeometry(w,h,d,2,radius)
      : new T.BoxGeometry(w,h,d)
    add(shape, x,y,z,color,angle,light)
  }
  function cylinder(x,y,z,top,bottom,h,color,light = false) {
    add(new T.CylinderGeometry(top,bottom,h,32),x,y,z,color,0,light)
  }
  function ball(x,y,z,w,h,d,color,tilt = 0,angle = 0,light = false) {
    const sphere = new T.SphereGeometry(1,12,10)
    add(sphere.scale(w,h,d).rotateZ(tilt), x,y,z,color,angle,light)
  }
  function panel(name,x,y,z,w,h,angle = 0) {
    const shape = new T.PlaneGeometry(w,h)
    const image = new T.Mesh(shape,new T.MeshBasicMaterial({ map: texture(name) }))
    if (name === 'window' && group === left) image.name = 'skyline'
    image.rotation.y = angle
    image.position.set(x,y,z)
    group.add(image)
  }
  function shade(x,y,z,w,d,opacity = .5) {
    const shadow = new T.Mesh(new T.PlaneGeometry(w,d), new T.MeshBasicMaterial({
      map: texture('shade'), color: '#27111f', transparent: true, opacity, depthWrite: false,
    }))
    shadow.rotation.x = -Math.PI / 2
    shadow.position.set(x,y,z)
    group.add(shadow)
  }
  const green = '#407948'
  function plant(x,y,z,s, pot = milk) {
    shade(x,y+.01,z,1.6*s,1.6*s)
    cylinder(x,y+.25*s,z,.33*s,.25*s,.5*s,pot)
    cylinder(x,y+.49*s,z,.36*s,.36*s,.11*s,pot)
    cylinder(x,y+.55*s,z,.31*s,.31*s,.02*s,ink)
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4
      const r = (.18 + i * .023) * s
      ball(x+r*Math.cos(a),y+s*(1.33-i*.048),z-r*Math.sin(a),.165*s,.52*s,.085*s,
        i%3 ? green : '#8cab49', -.25-i*.097,a)
    }
  }
  const parts = { box, cylinder, ball, panel, plant, shade, add }
  const groups = { left, back, base: floor, foreground, ornaments, desk, chair, media }
  function setWall(side) {
    group = groups[side]
  }
  group = floor
  // Plinth and individual floorboards.
  box(0,-.24,0,8.54,.46,6.66,trim,.13)
  for (let i=0; i<16; i++) {
    box(0,-.03,-3+i*.4,8.33,.08,.394,i%3 ? wood : new T.Color(wood).multiplyScalar(.91),.013)
  }
  // Woven rug, with an inset border.
  box(.33,.038,.76,4.37,.055,3.4,accent,.025)
  box(.33,.069,.76,4.05,.012,3.1,milk)
  box(.33,.078,.76,3.95,.012,3.0,accent)
  for (let i=0; i<27; i++) for (const z of [-.99,2.51]) box(-1.7+i*.155,.038,z,.061,.03,.13,milk)
  if (season !== 'summer') {
    for (let i=-2; i<=2; i++) box(.33+i*.59,.087,1.88,.27,.01,.27,pop,0,.785)
  }
  groups.shelves = new T.Group()
  groups.shelves.position.set(...shelfOrigin)
  groups.shelves.rotation.y = Math.PI / 2
  left.add(groups.shelves)
  groups.consoles = new T.Group()
  groups.consoles.position.set(3.03,0,0)
  groups.consoles.rotation.y = -Math.PI / 2
  media.add(groups.consoles)
  // Keep each interactive prop together, including its label and any
  // asynchronously loaded meshes. The cabinet's local X points at the viewer.
  const holders = { screen: groups.consoles, desk, shelf: groups.shelves }
  const props = OBJECTS.map(({ id, wall }) => {
    const holder = new T.Group()
    holder.name = id
    holders[wall].add(holder)
    groups[id] = holder
    return { holder, wall, amount: 0 }
  })
  for (const { id, x, scale } of plushSets) {
    const build = id === 'minion-duo' ? minionDuo : plushies
    const toys = build({ detail: 12 })
    // The shelf light sits directly above the white petals and the goggles.
    toys.material.color.setScalar(.74)
    toys.position.set(x, 2.24, .04)
    toys.scale.setScalar(scale)
    groups[id].add(toys)
  }
  // Only the headset lifts on hover. Its hook stays attached to the desk.
  const headphones = headset(true)
  headphones.position.set(-.32, .891, -.866)
  headphones.rotation.y = -.43
  headphones.scale.setScalar(.34)
  groups.headset.add(headphones)
  groups.lid = new T.Group()
  groups.lid.position.set(-1.94, 1.549, -1.72)
  desk.add(groups.lid)
  buildSetup(parts, setWall, palette, season)
  group = foreground
  // Ottoman and a book.
  shade(1.94,.1,1.18,2.56,2.4)
  group = ottoman
  cylinder(1.94,.35,1.18,.64,.61,.5,pop)
  cylinder(1.94,.62,1.18,.66,.66,.12,pop)
  group = book
  box(1.91,.731,1.18,.59,.09,.44,ink,.022,.2)
  box(1.91,.756,1.18,.57,.056,.42,milk,0,.2)
  box(1.91,.799,1.18,.59,.025,.44,trim,0,.2)
  box(1.91,.814,1.18,.38,.01,.06,milk,0,.2)
  for (const [parent, batch] of batches) {
    for (const [parts, material] of [[batch.solids,solid],[batch.lights,luminous]]) {
      if (!parts.length) continue
      const mesh = new T.Mesh(mergeGeometries(parts),material)
      mesh.castShadow = mesh.receiveShadow = material === solid
      parent.add(mesh)
    }
  }
  const sky = new T.HemisphereLight('#fff8f4','#f6c7ad')
  const sun = new T.DirectionalLight('#ffebd5')
  sun.position.set(4,8,5)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera, { left:-6,right:6,top:6,bottom:-6,near:.1,far:24 })
  sun.shadow.normalBias = .017
  sun.shadow.bias = -.00035
  const lamp = new T.PointLight('#ffa037',6,4)
  const fill = new T.PointLight('#ffb356',6,6)
  const screen = new T.PointLight('#739bff',1,3)
  lamp.position.set(-1.67,4.27,-2.13)
  fill.position.set(-3.1,3.33,.4)
  screen.position.set(-1.87,2.05,-1.79)
  const tvGlow = new T.PointLight('#ff8e53', 4, 4)
  tvGlow.position.set(2.26,3.27,-2.22)
  scene.add(tvGlow)
  scene.add(sky,sun,lamp,fill,screen)
  let lastView
  function illuminate(night, weather = 'clear', festive = true, look = 'clay') {
    ornaments.visible = festive
    const skyline = scene.getObjectByName('skyline')
    const painted = look === 'anime' ? 'anime' : 'plain'
    const view = [weather, night, painted].join()
    if (studio && lastView !== view) {
      lastView = view
      const map = new T.CanvasTexture(paint('skyline', { season, sky: weather, night, painted }))
      map.colorSpace = T.SRGBColorSpace
      if (skyline.material.map !== textures.get('window')) skyline.material.map.dispose()
      skyline.material.map = map
    }
    if (skyline) skyline.material.color.set(night ? '#9695ea' : '#ffffff')
    sky.color.set(night ? '#8da9ff' : '#fff5fa')
    sky.groundColor.set(night ? '#cf83bc' : '#ffceb3')
    sky.intensity = night ? 1.02 : 1.72
    sun.color.set(night ? '#bda8ff' : '#fff0df')
    sun.intensity = night ? .92 : 2.06
    lamp.intensity = night ? 10 : 3
    fill.intensity = night ? 17 : 4
    screen.intensity = night ? 4 : .6
    if (studio && !night) {
      const overcast = weather !== 'clear'
      sun.intensity = overcast ? 1.24 : 2.12
      fill.color.set(overcast || season === 'winter' ? '#a4ceff' : '#ffb356')
      fill.intensity = overcast ? 6 : 4
      lamp.intensity = overcast || season === 'winter' ? 7 : 3
    }
    if (studio && night) fill.color.set('#ffa14c')
  }
  // The open sides of the diorama need interior surfaces at eye level.
  const enclosure = new T.Mesh(new T.BoxGeometry(8.55, 5.3, 6.67), new T.MeshStandardMaterial({
    color: palette[1], side: T.BackSide, roughness: 1,
  }))
  enclosure.position.y = 2.63
  enclosure.visible = false
  scene.add(enclosure)
  // Clear sightlines to the selected area and its projected controls.
  function isolate(view, inside) {
    if (inside) {
      chair.visible = view === 'home'
      foreground.visible = ottoman.visible = book.visible = view !== 'screen'
      desk.visible = media.visible = groups.shelves.visible = true
      return
    }
    const home = view === 'home'
    chair.visible = foreground.visible = ottoman.visible = book.visible = home
    desk.visible = home || view === 'desk' || view === 'monitor' || view === 'laptop' || view === 'macbook'
    media.visible = home || view === 'screen'
    groups.shelves.visible = home || view === 'shelf' || view === 'window'
  }
  // Reuse the existing GPU texture, restoring the original stream on exit.
  function showProject(project) {
    const monitor = textures.get('stream')
    const canvas = monitor.image
    const image = project ? projectScreen(project) : paint('stream')
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    monitor.needsUpdate = true
  }
  // The fantasy season on the TV. Without one, the game that's always on.
  let sharpness
  function showSeason(season) {
    const tv = textures.get('game')
    sharpness ??= tv.anisotropy
    if (season) return seasonDrive(tv, season)
    tv.dispose()
    tv.anisotropy = sharpness
    tv.image = paint('game')
    tv.needsUpdate = true
  }
  function lift(id, easing) {
    let moving = false
    for (const prop of props) {
      const { holder, wall } = prop
      const goal = holder.name === id ? 1 : 0
      if (goal === prop.amount) continue
      const delta = goal - prop.amount
      const amount = Math.abs(delta) < .006 ? goal : prop.amount + delta * easing
      prop.amount = amount
      if (amount !== goal) moving = true
      holder.position.set(wall === 'screen' ? amount * .13 : 0, amount * .046, wall === 'screen' ? 0 : amount * .14)
    }
    return moving
  }
  return {
    scene, left, back, enclosure, lights: { sky, sun, lamp, fill }, lift, palette, solid,
    // What the blueprint look pulls apart (lookRenderer.js).
    parts: { left, back, desk, media, chair, ottoman, book, foreground, shelves: groups.shelves, base: floor }, shelf: groups.shelves, illuminate, isolate, showProject,
    // Drawn again when the wallpaper on its screen loads.
    openMac: onLoad => macbook(groups.lid, onLoad),
    // The Draft Assistant's screenshots on the monitor showProject draws on, which
    // showProject() clears again.
    showDraft: (first, second) => draftDemo(textures.get('stream'), first, second),
    showDemo: slug => projectDemo(textures.get('stream'), slug),
    showSeason,
  }
}
