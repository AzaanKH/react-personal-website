import * as T from 'three'
import { objectById } from '../data/room'
import { again } from '../lib/again'
import { titles, keepsakes } from './shelfLayout'

// The title treatment doubles as a usable spine or cover if a poster CDN is unavailable.
function printTitle({ item, width, height }) {
  const canvas = document.createElement('canvas')
  canvas.height = 512
  canvas.width = Math.round(canvas.height * width / height)
  const ctx = canvas.getContext('2d')
  const { bg, fg } = item.spine ?? { bg: item.trilogy ? '#212736' : '#583736', fg: '#fff0c9' }
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = fg
  for (const y of [21, 486]) ctx.fillRect(12, y, canvas.width - 24, 5)
  ctx.translate(canvas.width / 2, 256)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (item.book) {
    ctx.rotate(-Math.PI / 2)
    const lines = item.title.includes(', ') ? item.title.split(', ') : [item.spine.label]
    ctx.font = 'bold 38px sans-serif'
    if (lines.length === 1 && ctx.measureText(lines[0]).width > 490) {
      const split = lines[0].lastIndexOf(' ', Math.ceil(lines[0].length * .6))
      if (split > 0) lines.splice(0, 1, lines[0].slice(0, split), lines[0].slice(split + 1))
    }
    lines.forEach((line, index) => ctx.fillText(line, 0, (index - (lines.length - 1) / 2) * 51, 404))
  } else {
    const words = item.title.split(' ')
    ctx.font = 'bold 52px sans-serif'
    words.forEach((word, i) => ctx.fillText(word, 0, (i - (words.length - 1) / 2) * 59, canvas.width - 24))
  }
  ctx.resetTransform()
  return canvas
}

export function fitKeepsake(model, { x, angle, size }) {
  const pivot = new T.Group()
  pivot.add(model)
  pivot.rotation.y = angle
  const bounds = new T.Box3().setFromObject(pivot)
  const dimensions = bounds.getSize(new T.Vector3())
  const scale = size / Math.max(dimensions.x, dimensions.y, dimensions.z)
  const center = bounds.getCenter(new T.Vector3())
  pivot.scale.setScalar(scale)
  pivot.position.set(x - center.x * scale, 1.077 - bounds.min.y * scale, .13 - center.z * scale)
  model.traverse(part => {
    if (!part.isMesh) return
    part.castShadow = part.receiveShadow = true
    // The small metallic pieces need a diffuse component under the studio lights.
    if (part.material.metalness > .3) part.material.metalness = .3
  })
  return pivot
}

function loadPoster(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

export function dressShelf(shelf, draw) {
  let disposed = false
  const faces = titles.map(entry => {
    const { item, x, y, width, height } = entry
    const map = new T.CanvasTexture(printTitle(entry))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const face = new T.Mesh(new T.PlaneGeometry(width - .012, height - .014), new T.MeshBasicMaterial({ map }))
    face.position.set(x, y, .321)
    shelf.getObjectByName(item.id).add(face)
    return { map, item }
  })

  // Keep the first paint independent of poster hosts and the model decoder.
  function load() {
    for (const { map, item } of faces) {
      if (!item.source) continue
      again(() => loadPoster(item.stage.src)).then(image => {
        if (disposed) return
        const canvas = map.image
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
        map.needsUpdate = true
        draw()
      }).catch(() => {}) // Its printed title stays.
    }
    again(() => import('./shelfModels')).then(({ loadKeepsake }) => {
      if (disposed) return
      for (const entry of keepsakes) {
        const src = objectById(entry.id).stage.model?.shelf
        if (!src) continue
        again(() => loadKeepsake(src)).then(model => {
          if (disposed) {
            disposeMeshes(model)
            return
          }
          const holder = shelf.getObjectByName(entry.id)
          for (const child of holder.children) child.visible = false
          holder.add(fitKeepsake(model, entry))
          draw()
        }).catch(error => console.warn('Using the built-in shelf miniature', entry.id, error))
      }
    }).catch(error => console.warn('Using the built-in shelf miniatures', error))
  }
  return { load, dispose() { disposed = true } }
}

export function disposeMeshes(root) {
  root.traverse(object => {
    object.geometry?.dispose()
    object.material?.map?.dispose()
    object.material?.dispose()
    object.shadow?.dispose()
  })
}
