// React Fast Refresh's dev preamble, loaded as a module: `netlify dev` serves the
// netlify.toml CSP, which blocks the inline copy react() would add to index.html (see
// externalReactPreamble in vite.config.js). It must be the first import. Empty in builds.
import '@vitejs/plugin-react/preamble'
// Dev only: the break-ui data switch (?data=worst). Must run before the app's stores load.
import './dev/breakUi'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { getPost } from './lib/posts'
import { parseLocation } from './lib/routes'
import loadCamera from './studio/loadCamera'
import './index.css'

const container = document.getElementById('root')

// The build prerenders each page's HTML into #root (vite.config.js) for crawlers and a
// faster first paint. React replaces it on its first commit rather than hydrating it:
// what the app shows depends on the visitor (theme, cached Steam and Sleeper data, the
// clock), so the two would never match exactly.
const start = () =>
  ReactDOM.createRoot(container).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )

const { page, slug } = parseLocation(window.location.pathname)
// Start fetching the renderer alongside React's first render. Stage handles
// failures with the still image and defers WebGL setup until the page enters.
if ((page === 'home' || page === 'room') && window.WebGL2RenderingContext) {
  loadCamera().catch(() => {})
}

// A built page's HTML has only the styles its own elements use, and the stylesheet at the end of
// <body> has the rest (vite/criticalCss.js). Chromium runs scripts after it; Safari doesn't wait,
// and drew the app's first elements unstyled. For one that failed, the inline script in index.html
// reloads the page, and the time limit is for when it can't.
const stylesheet = document.querySelector('body > link[rel="stylesheet"]')
const hasStyles = () => {
  try {
    return stylesheet.sheet.cssRules.length > 0
  } catch {
    return false // No sheet yet, or one that failed: reading its rules throws.
  }
}
const styled = stylesheet && !hasStyles()
  ? new Promise(resolve => {
    stylesheet.onload = resolve
    setTimeout(resolve, 10_000)
  })
  : null

// On a prerendered post, load the body first, so the text already on screen isn't
// swapped for the "Loading…" fallback and back.
const post = page === 'blog' && slug && container.hasChildNodes() ? getPost(slug) : null
if (styled || post) Promise.allSettled([styled, post?.ready()]).then(start)
else start()

// Everything arrived: the script in index.html stops watching, and a later visit gets its own
// three reloads.
function loaded() {
  window.appLoaded = true
  try {
    sessionStorage.removeItem('reloads')
  } catch {
    // Storage blocked.
  }
}
if (import.meta.env.DEV || hasStyles()) loaded()
else stylesheet?.addEventListener('load', loaded)
