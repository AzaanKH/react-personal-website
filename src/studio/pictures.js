import { again, loadImage } from '../lib/again'

// Pictures drawn onto the room's screens. Each loads once and is shared between visits.
// Resolves to null if it can't be loaded, and is tried again next time.
const pictures = new Map()
export function loadPicture(src) {
  if (!pictures.has(src)) {
    pictures.set(src, again(() => loadImage(src)).catch(() => {
      pictures.delete(src)
      return null
    }))
  }
  return pictures.get(src)
}
