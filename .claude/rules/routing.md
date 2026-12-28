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
- `/gaming`, `/interests` and then `/room` became part of Home. `routes.home.aliases` maps them in the browser and `netlify.toml` 301s them; keep the two in sync (a test checks). The browser carries a fragment through a redirect, so `/room#ddia` still opens that card.
- App keeps the query and the fragment when it canonicalizes a path, and HomePage goes to the place the fragment names.

## History, focus and scroll

- After in-app navigation, `PageTransition` focuses the new page's `[data-page-focus]` element if it has one, else its `h1`.
- A link opens a page at its top; Back and Forward return to where `<main>` was, kept per history entry for this page load. Home is left out: it scrolls to the room's own areas.
- App stores the page an entry came from as `back` in its state. `RouteLink back` ("All projects", "All posts") goes back in history when its href matches, so the link and the browser's Back agree.
- **A Back the browser made itself shows its result at once** (`browserMoved` in `lib/history.js`). iOS Safari has already drawn the page you swipe to, so playing our transition after it flashed the old page. Controls on the page use `goBack()`, which keeps the transition.

## Header (`components/Navigation.jsx`)

- At 760px and below the links collapse behind a Menu button. Safari doesn't focus a tapped link, so the menu closes on a `pointerdown` outside the header, not on blur: closing on blur made the tap land on the page underneath.
- The menu works before React: the inline script in `index.html` runs it on the prerendered header (marked `data-prerendered`), with the same Escape, outside-press and focus behaviour. React's header starts from the menu state and focus it finds there, so change both together. That script counts on the menu's markup: `#site-links`, `menu-open`, and the button's two icons in order.
- On a page reached from a close-up in the room, the Home link becomes "Back to room" and stays visible while the menu is closed.
- Nothing may scroll sideways at 320-375px (the browser suite checks). A new nav item is the likeliest thing to break it.

## Prerendering (`prerender-pages` in `vite.config.js`)

- The build writes an HTML file per page, post and project with its own head and content, plus `sitemap.xml`, `rss.xml` and a share image for each post and project (`vite/ogImage.js`). The HTML comes from an SSR build of `src/entry-server.jsx`.
- The browser does not hydrate. `main.jsx` uses `createRoot`, which replaces the HTML, because what shows depends on the visitor (theme, cached data, clock).
- `renderHead` throws if `index.html` loses a tag listed in `HEAD_TAGS`. Keep the key attribute first (`<meta name="…" content="…">`), and leave the JSON-LD script empty: the `home-head` plugin fills it.
- **Styles in the HTML** (`vite/criticalCss.js`): each page carries the rules its prerendered HTML uses, and the whole stylesheet loads at the end of `<body>`, so text shows without waiting for it. `main.jsx` starts React once it has loaded, because Safari runs scripts without waiting for it. A rule is kept when every class, id, tag and attribute it names is in the page. `tests/e2e/pages.spec.js` compares every element's styles with and without the stylesheet. A class the inline script adds (`dark`, `menu-open`) isn't in the page yet, so it goes in `ADDED_LATER` there.
- **A connection lost while loading** (the end of the inline script in `index.html`): browsers don't ask again for a script or stylesheet that failed. After such an error the script asks for the favicon (after 1, 2, 4... 64 seconds). A lost stylesheet is then fetched and put in the link's place as a `<style>`, without a reload, as React may be running. If a script failed, or React hasn't started four seconds after the styles are back (WebKit can leave half a script waiting without an error), it fetches the page's scripts, preloads and stylesheet again and reloads. Without those fetches Safari reuses the half it had of a file and fails again. It never reloads once React has started (the prerendered header is gone), nor a page that was itself reloaded, so it can't loop, nor one with text or the cursor in the contact form. Nothing else recovers: a lost 3D room keeps its still picture until the next load. `tests/e2e/recovery.spec.js` covers it.
- Home also preloads the 3D code, which App would otherwise ask for only after it runs.
- `node_modules` code goes in its own `vendor` chunk (three.js apart), so it stays cached across deploys.

## `netlify.toml`

- **Never add a `/*` → `/index.html` rewrite.** Under `netlify dev` it turns Vite's `/src/*` and `/@vite/*` modules into HTML and the page goes blank. SPA routes are listed one by one (a test checks each page has one).
- **Content-Security-Policy:** inline scripts are allowed by hash. Editing the inline script in `index.html` fails the build until the hash is updated; the error prints the new one. `.gitattributes` keeps `index.html` LF because CRLF would change the hash.
- A new third-party host goes in `connect-src` (browser API calls) or `font-src`/`style-src`. Images from any https host are allowed.
- **Caching:** `/assets/*` and `/fonts/*` are kept for a year, so a changed font needs a new file name. Pictures and models under `/room/` and `/projects/` are kept for a day, then refreshed in the background: a visitor can see a replaced one once more. Those headers name folders, because `/room/*` and `/projects/*` would match the pages too.
- `netlify dev` serves the CSP too, so the React Fast Refresh preamble must stay the first import in `main.jsx`, with `externalReactPreamble` in `vite.config.js`. Without both, the dev page is blank ("can't detect preamble").
- Unknown paths get `public/404.html` in production and Vite's fallback in dev.
