// The 3D stage on the room's cards. Loaded with import() only when a card that needs it
// opens, so three.js never reaches the main bundle (vite.config.js keeps it out of the
// vendor chunk too). Everything here runs in the browser only.
import {
  ACESFilmicToneMapping,
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  OrthographicCamera,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildPc } from './pcScene.js'

const FULL_TURN = Math.PI * 2
const PITCH_LIMIT = 0.6
const IDLE_SPIN = 0.18 // radians per second while nobody is touching it

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

// Fits any model into a 2-unit box centred on the origin.
function normalize(object) {
  const box = new Box3().setFromObject(object)
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  const scale = 2 / Math.max(size.x, size.y, size.z)
  object.position.sub(center.multiplyScalar(scale))
  object.scale.setScalar(scale)
  const wrapper = new Group()
  wrapper.add(object)
  return wrapper
}

// Coloured light that stands in for each object's own lighting.
function addGlow(scene, glow) {
  if (!glow) return () => {}
  const light = new PointLight('#ffffff', 0, 6, 1.6)
  light.position.set(0, -0.2, 1.4)
  scene.add(light)
  const fixed = { ring: '#7ee0a1', bar: '#4a8fd6', screens: '#7fb2ff' }[glow]
  if (fixed) {
    light.color.set(fixed)
    light.intensity = 2.2
    return () => {}
  }
  // 'rgb': the keyboard's auto mode, a slow cycle around the colour wheel.
  light.intensity = 3
  const color = new Color()
  return (time) => light.color.copy(color.setHSL((time / 6000) % 1, 0.9, 0.55))
}

// Every card draws with the same renderer. Making one, with its environment map, blocks the
// page each time, and dispose() doesn't free its WebGL context: only garbage collection does,
// and browsers allow about 16. Between cards it waits here, holding little more than the map.
let spare = null

function takeStage() {
  const kept = spare
  spare = null
  if (kept && !kept.lost && !kept.renderer.getContext().isContextLost()) return kept
  kept?.renderer.dispose()
  const canvas = document.createElement('canvas')
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  const pmrem = new PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04)
  room.dispose()
  pmrem.dispose()
  const stage = { canvas, renderer, environment, lost: false }
  // The browser may restore a lost context, but not the environment map drawn in it.
  canvas.addEventListener('webglcontextlost', () => { stage.lost = true })
  return stage
}

function returnStage(stage) {
  stage.canvas.remove()
  // Frees the full-size buffers and wipes the last frame, or the next card would open on it.
  stage.renderer.setSize(1, 1, false)
  // Two cards were open at once, or this one is no use to the next.
  if (spare || stage.lost) {
    stage.environment.dispose()
    stage.renderer.dispose()
  } else spare = stage
}

// Creates the viewer in `host`, an empty element. Options:
//   src          a .glb URL, or
//   scene: 'pc'  the PC built in code (then setExploded() pulls it apart)
//   pose         initial photo angle, with manual playback for shelf models
//   glow         'rgb' | 'ring' | 'bar' | 'screens'
//   onSpin       called once, when it has been turned a full 360° by hand
//   reducedMotion  no idle spin, no tweened explode
// Only models with a Display_Stand group expose the stand toggle.
export function createViewer(host, { src, scene: sceneName, pose, glow, onSpin, reducedMotion = false } = {}) {
  const stage = takeStage()
  const { canvas, renderer, environment } = stage
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  host.append(canvas)

  const scene = new Scene()
  scene.environment = environment.texture
  const isDuo = sceneName === 'minion-duo'
  const isPlush = isDuo || sceneName === 'plush'
  // Less reflected light keeps the yellow fabric and silver rims distinct.
  scene.environmentIntensity = isDuo ? .32 : .8
  scene.add(new HemisphereLight('#fff4e0', '#2a2018', 0.3))
  const key = new DirectionalLight('#ffe2bf', 1.6)
  key.position.set(2.5, 3, 2)
  scene.add(key)
  if (pose) {
    const rim = new DirectionalLight('#c9deff', 1.7)
    rim.position.set(-3, 2, -2)
    scene.add(rim)
  }

  // Orthographic projection keeps the goggles centered even at the ends of a row.
  const camera = isPlush
    ? new OrthographicCamera(-1, 1, 1, -1, .1, 50)
    : new PerspectiveCamera(32, 1, .1, 50)
  camera.position.set(0, isPlush ? 0 : .35, 5.2)
  camera.lookAt(0, 0, 0)

  const pivot = new Group()
  let turnTargets = [pivot]
  scene.add(pivot)
  const tickGlow = addGlow(scene, glow)

  let pc = null
  let stand = null
  let disposed = false
  const loaded = (async () => {
    if (sceneName === 'pc') {
      pc = buildPc()
      pivot.add(pc.group)
      return
    }
    if (sceneName === 'headset') {
      const { headset } = await import('../../../studio/headset')
      if (!disposed) pivot.add(normalize(headset()))
      return
    }
    if (isPlush) {
      const { minionDuo, plushies } = await import('../../../studio/minions')
      if (disposed) return
      const build = isDuo ? minionDuo : plushies
      const toys = build({ turnable: true })
      turnTargets = toys.children
      pivot.add(normalize(toys))
      return
    }
    const gltf = await loader.loadAsync(src)
    if (disposed) return
    const model = normalize(gltf.scene)
    if (pose) {
      // Preserve the source colors of unlit photographic details such as the cap patch.
      model.traverse(part => {
        if (part.material?.isMeshBasicMaterial) part.material.toneMapped = false
      })
      const base = model.getObjectByName('Display_Stand')
      if (base) {
        // Measure the helmet alone once, before the pivot starts rotating.
        const parent = base.parent
        base.removeFromParent()
        const offset = new Box3().setFromObject(model).getCenter(new Vector3()).negate()
        parent.add(base)
        stand = { base, model, offset }
      }
    }
    pivot.add(model)
  })()

  // Orbit state: yaw/pitch with a little momentum.
  // The PC's glass side faces +x, so it starts turned to show it.
  const initialYaw = pose?.yaw ?? (sceneName === 'pc' ? -1.05 : isPlush ? 0 : -.5)
  const initialPitch = pose?.pitch ?? 0.12
  let yaw = initialYaw
  let pitch = initialPitch
  const autoSpin = !pose && !reducedMotion
  let spinning = autoSpin
  let resumeTimer
  let velocity = 0
  let turned = 0
  let spun = false
  let dragging = null

  // A manual turn can stop the render loop. Wake it once when idle spin resumes.
  function pauseIdleSpin() {
    if (!autoSpin || !spinning) return
    clearTimeout(resumeTimer)
    resumeTimer = setTimeout(() => {
      resumeTimer = undefined
      wake()
    }, 2500)
  }

  const noteTurn = (delta) => {
    turned += Math.abs(delta)
    if (!spun && turned >= FULL_TURN) {
      spun = true
      onSpin?.()
    }
  }

  const onPointerDown = (event) => {
    if (event.button !== 0 || !event.isPrimary) return
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now() }
    canvas.setPointerCapture(event.pointerId)
    velocity = 0
  }
  const onPointerMove = (event) => {
    if (!dragging || event.pointerId !== dragging.id) return
    const now = performance.now()
    const dx = (event.clientX - dragging.x) * 0.01
    const dy = (event.clientY - dragging.y) * 0.006
    yaw += dx
    pitch = MathUtils.clamp(pitch + dy, -PITCH_LIMIT, PITCH_LIMIT)
    velocity = reducedMotion ? 0 : MathUtils.clamp(dx / Math.max(now - dragging.t, 1), -.009, .009)
    noteTurn(dx)
    dragging = { ...dragging, x: event.clientX, y: event.clientY, t: now }
    wake()
  }
  const onPointerUp = (event) => {
    if (dragging?.id !== event.pointerId) return
    if (performance.now() - dragging.t > 80) velocity = 0
    dragging = null
    pauseIdleSpin()
  }
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)

  // Explode tween for the PC (0 = assembled, 1 = apart).
  let explode = 0
  let explodeTarget = 0

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    renderer.setSize(width, height, false)
    const aspect = width / height
    if (isPlush) {
      // The normalized row is two units wide. Leave vertical room for a tilted turn.
      const halfHeight = Math.max(isDuo ? .82 : .68, 1.16 / aspect)
      camera.top = halfHeight
      camera.bottom = -halfHeight
      camera.right = halfHeight * aspect
      camera.left = -camera.right
    } else {
      // A long games list can make the stage taller than it is wide.
      // Fit the shorter axis, allowing extra clearance for a visible stand.
      camera.aspect = aspect
      const distance = pose ? (stand?.base.visible ? 5.32 : 4.28) : 5.2
      camera.position.z = distance / Math.min(1, aspect)
      camera.lookAt(0, 0, 0)
    }
    camera.updateProjectionMatrix()
    wake()
  }
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas)

  // Renders only while something moves, and not at all while offscreen.
  let frame = 0
  let visible = true
  let last = performance.now()
  const loop = (now) => {
    frame = 0
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    let moving = Boolean(dragging) || Math.abs(velocity) > 0.00002 || Math.abs(explode - explodeTarget) > 0.001 || glow === 'rgb'

    if (!dragging && Math.abs(velocity) > 0.00002) {
      const delta = velocity * dt * 1000
      yaw += delta
      noteTurn(delta)
      velocity *= Math.pow(0.04, dt)
    }
    if (!dragging && spinning && !resumeTimer) {
      yaw += (pose ? .65 : IDLE_SPIN) * dt
      moving = true
    }
    if (pc) {
      explode = reducedMotion ? explodeTarget : MathUtils.damp(explode, explodeTarget, 7, dt)
      pc.setExplode(explode)
    }
    tickGlow(now)
    for (const target of turnTargets) target.rotation.set(pitch, yaw, 0)
    renderer.render(scene, camera)
    if (moving && visible && !disposed) frame = requestAnimationFrame(loop)
  }
  function wake() {
    if (!frame && visible && !disposed) {
      last = performance.now()
      frame = requestAnimationFrame(loop)
    }
  }
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) wake()
  })
  intersection.observe(canvas)
  const ready = loaded.then(() => {
    if (disposed) return
    resize()
    // Keep the still until the frame scheduled by resize has drawn the toys.
    if (isPlush) return new Promise(resolve => requestAnimationFrame(resolve))
  })

  function setSpinning(value) {
    clearTimeout(resumeTimer)
    resumeTimer = undefined
    spinning = value
    velocity = 0
    wake()
  }

  return {
    ready,
    get hasStand() { return Boolean(stand) },
    setStandVisible(visible) {
      if (!stand) return
      stand.base.visible = visible
      if (visible) stand.model.position.set(0, 0, 0)
      else stand.model.position.copy(stand.offset)
      resize()
    },
    setSpinning,
    resetPose() {
      yaw = initialYaw
      pitch = initialPitch
      setSpinning(false)
    },
    setExploded(next) {
      explodeTarget = next ? 1 : 0
      pauseIdleSpin()
      wake()
    },
    rotateBy(delta) {
      yaw += delta
      noteTurn(delta)
      pauseIdleSpin()
      wake()
    },
    dispose() {
      disposed = true
      clearTimeout(resumeTimer)
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      intersection.disconnect()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      scene.traverse((object) => {
        object.geometry?.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) {
          if (!material) continue
          for (const value of Object.values(material)) if (value?.isTexture) value.dispose()
          material.dispose()
        }
      })
      returnStage(stage)
    },
  }
}
