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
  import('./studio/camera').catch(() => {})
}

// A built page's HTML has only the styles its own elements use, and the stylesheet at the end of
// <body> has the rest (vite/criticalCss.js). Chromium runs scripts after it; Safari doesn't wait,
// and drew the app's first elements unstyled. `sheet` is null until it has loaded. The time limit
// is for a stylesheet that failed before this ran, whose error event has already passed.
const stylesheet = document.querySelector('body > link[rel="stylesheet"]')
const styled = stylesheet && !stylesheet.sheet
  ? new Promise(resolve => {
    stylesheet.onload = stylesheet.onerror = resolve
    setTimeout(resolve, 10_000)
  })
  : null

// On a prerendered post, load the body first, so the text already on screen isn't
// swapped for the "Loading…" fallback and back.
const post = page === 'blog' && slug && container.hasChildNodes() ? getPost(slug) : null
if (styled || post) Promise.allSettled([styled, post?.ready()]).then(start)
else start()
