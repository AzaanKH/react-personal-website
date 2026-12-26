// Loads something again after the connection dropped, once the site answers: the browser never
// does this for a file that failed. Nothing here runs unless `load` fails. Before React starts,
// the inline script in index.html reloads the page instead.
//
// The site answering doesn't mean this file will (its host may be down, or a deploy removed it),
// so it gets `tries` more goes and then the last error.
export async function again(load, tries = 3) {
  for (;;) {
    try {
      return await load()
    } catch (error) {
      if (!tries-- || !(await siteAnswers())) throw error
    }
  }
}

// Whether the site answers within about three minutes. Everything that failed shares one small
// request at a time, sooner when the browser says it's back online.
let answer = null
function siteAnswers() {
  answer ??= ask().finally(() => { answer = null })
  return answer
}

async function ask() {
  for (const seconds of [1, 2, 4, 8, 16, 30, 30, 30, 30, 30]) {
    await new Promise((resolve) => {
      setTimeout(resolve, seconds * 1000)
      window.addEventListener('online', resolve, { once: true })
    })
    try {
      // A picture, so that an error page or a Wi-Fi login page doesn't count.
      const response = await fetch('/favicon.svg', { method: 'HEAD', cache: 'no-store' })
      if (response.ok && /svg/.test(response.headers.get('content-type'))) return true
    } catch {
      // Still offline.
    }
  }
  return false
}
