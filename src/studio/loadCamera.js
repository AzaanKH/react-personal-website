import { again } from '../lib/again'

// Loads camera.js, the 3D code, for main.jsx and useStudioRoom.js, and again after a lost connection.
//
// Safari never asks again for a module that arrived when one it imports didn't: every later
// import() fails without a request. So wait for each file by itself first, on a preload link,
// and import once all of them are here. The build lists them on every page (vite.config.js).
// Safari before 17 can't preload modules, and imports straight away. The time limit is in case a
// browser never says a file has arrived.
async function load() {
  const files = document.querySelector('meta[name="room-files"]')?.content.split(' ') ?? []
  if (document.createElement('link').relList?.supports?.('modulepreload')) {
    await Promise.race([Promise.all(files.map(arrived)), new Promise((resolve) => setTimeout(resolve, 10_000))])
  }
  return import('./camera')
}

function arrived(href) {
  return new Promise((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'modulepreload'
    link.crossOrigin = ''
    link.href = href
    link.onload = () => {
      link.remove()
      resolve()
    }
    link.onerror = () => {
      link.remove()
      reject(new Error(`Couldn't load ${href}`))
    }
    document.head.append(link)
  })
}

let camera = null
export default function loadCamera() {
  camera ??= again(load).catch((error) => {
    camera = null
    throw error
  })
  return camera
}
