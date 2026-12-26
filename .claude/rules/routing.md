---
paths:
  - "src/App.jsx"
  - "src/main.jsx"
  - "src/entry-server.jsx"
  - "src/lib/routes.js"
  - "src/lib/history.js"
  - "src/components/Navigation.jsx"
  - "src/components/PageTransition.jsx"
  - "src/components/RouteLink.jsx"
  - "src/pages/**"
  - "vite.config.js"
  - "vite/**"
  - "netlify.toml"
  - "index.html"
---

# Routing, prerendering and hosting

## Routes

- `src/lib/routes.js` is the single source of truth: path, nav label, title, description, aliases. `applyPageMetadata(page)` updates the head on each page change.
- App's route state is `{ page, slug }`. `slug` is set for any path under `/blog/` or `/projects/`, even a malformed one, so a bad URL shows "Post not found" or the projects list instead of Home.
- `/gaming` and `/interests` were folded into `/room`. `routes.room.aliases` maps them in the browser and `netlify.toml` 301s them; keep the two in sync (a test checks).
- App keeps `location.hash` when it canonicalizes a path, and RoomPage scrolls to it.

## History, focus and scroll

- After in-app navigation, `PageTransition` focuses the new page's `[data-page-focus]` element if it has one, else its `h1`.
- A link opens a page at its top; Back and Forward return to where `<main>` was, kept per history entry for this page load. The Room is left out: it scrolls to its own areas.
- App stores the page an entry came from as `back` in its state. `RouteLink back` ("All projects", "All posts") goes back in history when its href matches, so the link and the browser's Back agree.
- **A Back the browser made itself shows its result at once** (`browserMoved` in `lib/history.js`). iOS Safari has already drawn the page you swipe to, so playing our transition after it flashed the old page. Controls on the page use `goBack()`, which keeps the transition.

## Header (`components/Navigation.jsx`)

- At 760px and below the links collapse behind a Menu button. Safari doesn't focus a tapped link, so the menu closes on a `pointerdown` outside the header, not on blur: closing on blur made the tap land on the page underneath.
- On a page reached from the Room, the Room link becomes "Back to room" and stays visible while the menu is closed.
- Nothing may scroll sideways at 320-375px (the browser suite checks). A new nav item is the likeliest thing to break it.

## Prerendering (`prerender-pages` in `vite.config.js`)

- The build writes an HTML file per page, post and project with its own head and content, plus `sitemap.xml`, `rss.xml` and a share image for each post and project (`vite/ogImage.js`). The HTML comes from an SSR build of `src/entry-server.jsx`.
- The browser does not hydrate. `main.jsx` uses `createRoot`, which replaces the HTML, because what shows depends on the visitor (theme, cached data, clock).
- `renderHead` throws if `index.html` loses a tag listed in `HEAD_TAGS`. Keep the key attribute first (`<meta name="…" content="…">`), and leave the JSON-LD script empty: the `home-head` plugin fills it.
- **Styles in the HTML** (`vite/criticalCss.js`): each page carries the rules its prerendered HTML uses, and the whole stylesheet loads at the end of `<body>`, so text shows without waiting for it. `main.jsx` starts React once it has loaded, because Safari runs scripts without waiting for it. A rule is kept when every class, id, tag and attribute it names is in the page. `tests/e2e/pages.spec.js` compares every element's styles with and without the stylesheet. A class the theme script adds to `<html>` isn't in the page yet, so it goes in `LATER_ON_HTML` there.
- **A connection lost while loading** (the second inline script in `index.html`): browsers don't ask again for a script or stylesheet that failed. The script waits until the site answers (a small request after 1, 2, 4... and then every 30 seconds, none while hidden) and reloads the page. WebKit can leave a half-loaded file waiting without an error, so a page not started after five seconds also asks whether the site still answers. `main.jsx` sets `window.appLoaded` to end all this. It stops after three reloads in a row, or one where storage is blocked, so a file missing from the site can't reload forever; `main.jsx` clears the count too. Text already in the contact form is saved first, and `lib/contactForm.js` picks up what was typed before React started. `tests/e2e/recovery.spec.js` covers it.
- Home and the Room also preload the 3D code, which App would otherwise ask for only after it runs. Every page names those files in `<meta name="room-files">`, for `studio/loadCamera.js`.
- `node_modules` code goes in its own `vendor` chunk (three.js apart), so it stays cached across deploys.

## `netlify.toml`

- **Never add a `/*` → `/index.html` rewrite.** Under `netlify dev` it turns Vite's `/src/*` and `/@vite/*` modules into HTML and the page goes blank. SPA routes are listed one by one (a test checks each page has one).
- **Content-Security-Policy:** inline scripts are allowed by hash. Editing one in `index.html` fails the build until its hash is updated; the error prints the new one. `.gitattributes` keeps `index.html` LF because CRLF would change the hash.
- A new third-party host goes in `connect-src` (browser API calls) or `font-src`/`style-src`. Images from any https host are allowed.
- **Caching:** `/assets/*` and `/fonts/*` are kept for a year, so a changed font needs a new file name. Pictures and models under `/room/` and `/projects/` are kept for a day, then refreshed in the background: a visitor can see a replaced one once more. Those headers name folders, because `/room/*` and `/projects/*` would match the pages too.
- `netlify dev` serves the CSP too, so the React Fast Refresh preamble must stay the first import in `main.jsx`, with `externalReactPreamble` in `vite.config.js`. Without both, the dev page is blank ("can't detect preamble").
- Unknown paths get `public/404.html` in production and Vite's fallback in dev.
