// Loads something again when the connection dropped, once the site answers. The browser never
// does this for a script or an image that failed. Before React runs, the inline script in
// index.html reloads the page instead.

// Resolves when the site answers. Everything that's waiting shares one small request, sent
// after 1, 2, 4... and then every 30 seconds, at once when the browser says it's back online,
// and never while the page is hidden.
let answer = null
let loading = 0
export function siteAnswers() {
  answer ??= ask().finally(() => { answer = null })
  return answer
}

async function ask() {
  for (let wait = 1000; ; wait = Math.min(wait * 2, 30_000)) {
    await pause(wait)
    if (await reached()) return
  }
}

async function reached() {
  try {
    return (await fetch(location.href, { method: 'HEAD', cache: 'no-store' })).ok
  } catch {
    // Offline. WebKit can leave a file that was part way through waiting forever, without an
    // error. Nothing still loading can arrive now, and stopping it all makes those fail. After a
    // second, because leaving the page also ends up here, and this would stop that too.
    if (loading) {
      await pause(1000)
      window.stop()
    }
    return false
  }
}

// So while anything is loading, ask every five seconds whether the connection is still there.
let watching = false
async function watch() {
  if (watching) return
  watching = true
  for (;;) {
    await pause(5000)
    if (!loading) break
    if (!answer) await reached()
  }
  watching = false
}

function pause(ms) {
  return new Promise((resolve) => {
    let due = false
    const go = () => {
      if (!due || document.hidden) return
      clearTimeout(timer)
      window.removeEventListener('online', now)
      document.removeEventListener('visibilitychange', go)
      resolve()
    }
    const now = () => {
      due = true
      go()
    }
    const timer = setTimeout(now, ms)
    window.addEventListener('online', now)
    document.addEventListener('visibilitychange', go)
  })
}

// `load` returns a promise. The site answering doesn't mean this file will (its host may be
// down, or a deploy removed it), so it gets `tries` more goes and then the last error.
export async function again(load, tries = 3) {
  for (;;) {
    loading++
    watch()
    try {
      return await load()
    } catch (error) {
      if (!tries--) throw error
    } finally {
      loading--
    }
    await siteAnswers()
  }
}

export function loadImage(src, crossOrigin) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    if (crossOrigin) image.crossOrigin = crossOrigin
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Couldn't load ${src}`))
    image.src = src
  })
}
