// Pictures drawn onto the room's screens. Each loads once and is shared between visits.
// Resolves to null if it can't be loaded, and is tried again next time.
const pictures = new Map()
export const hasPicture = src => pictures.has(src)
export function loadPicture(src) {
  if (!pictures.has(src)) {
    pictures.set(src, new Promise(resolve => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => {
        pictures.delete(src)
        resolve(null)
      }
      image.src = src
    }))
  }
  return pictures.get(src)
}
