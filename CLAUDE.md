# Claude AI Memory - React Portfolio Project

## Quick Start

**Always use `netlify dev`** (not `npm run dev`). It loads `.env`, runs the Netlify Functions, and proxies Vite at http://localhost:8888.

```bash
netlify dev
npm run check      # lint + unit tests + build — run before committing
npm run test:live  # network smoke test of /api/steam (TEST_BASE_URL to override)
npm run add -- movie "Dune: Part Two" 2024   # also show|anime|game; see "Room"
```

---

## Architecture Overview

**"Architectural Minimalism" (v8)**: a single-page app with a hand-rolled router. `App.jsx` holds `activePage`; `pushState`/`popstate` keep the URL in sync. No router library.

| Layer | Technology |
|-------|-----------|
| Framework | React 19.3 + Vite 8 |
| Styling | Tailwind CSS 3.4 + CSS custom properties (`--color-*`). Tailwind 4 migration not done yet. |
| Animation | Motion 12 (`motion/react`) |
| Icons | lucide-react 1.x. Brand icons were removed upstream, so GitHub/LinkedIn are in `components/BrandIcons.jsx`. |
| Contact | `POST /api/contact` function → Resend email; Netlify platform rate limit |
| Steam | `GET /api/steam` function (always the configured `STEAM_ID`) |
| Weather | `/.netlify/functions/weather` → Open-Meteo |
| Fantasy football | Sleeper API, fetched **directly from the browser** (no key, CORS `*`) |
| Posters | TMDB (movies/shows/anime), Steam CDN, IGDB (non-Steam games). IDs stored in `src/data/interests.json` by `npm run add` |
| Blog | MDX 3 (`@mdx-js/rollup`, remark-gfm, remark-frontmatter), compiled at build time. See "Blog" |
| Tests | Vitest 5 + Testing Library + jsdom (`tests/unit`) |
| Node | 24 (netlify.toml, CI, `.nvmrc`); Vite 8 needs ≥ 22.12 |

---

## Routing (`src/lib/routes.js`)

- `routes` is the single source of truth: path, nav label, `<title>`, meta description.
- `applyPageMetadata(page)` updates title, description, canonical, og:*, twitter:* on every page change.
- **Prerender** (`prerender-pages` plugin in `vite.config.js`): after the client build it writes `dist/<page>.html`, `dist/blog/<slug>.html`, and `dist/projects/<slug>.html`: the built `index.html` with that URL's head (`renderHead`: title, description, canonical, og/twitter tags, `og:type`, JSON-LD) **and the app's HTML inside `#root`**, plus `sitemap.xml` and `rss.xml` from the same list, and a share image per post (`og/blog/<slug>.png`, drawn by `vite/ogImage.js` with `@resvg/resvg-js` and the two font files in `vite/og/`; pages and projects use `public/og-image.png`). The HTML comes from a second, SSR build of `src/entry-server.jsx` (output in `node_modules/.prerender`), so **everything a page renders must work without `window`**: guard it, keep browser access in effects, and give `useSyncExternalStore` a server snapshot. A page that throws there fails `npm run build`. The browser does not hydrate: `main.jsx` uses `createRoot`, which replaces the HTML on first commit, because what the app shows depends on the visitor (theme, cached data, clock). On a post URL it awaits `post.ready()` first so the text isn't swapped for "Loading…". Netlify serves `/projects` from `projects.html` because a static file shadows the non-forced SPA rewrite; under `netlify dev` the rewrite to `index.html` still applies. `renderHead` throws if `index.html` loses one of the tags in `HEAD_TAGS` (key attribute first: `<meta name="…" content="…">`) or its JSON-LD script, which `index.html` keeps empty: the `home-head` plugin fills it, in dev too.
- Nav and in-page links use `components/RouteLink.jsx`: a real `<a href>` that does client-side navigation on a plain left click and leaves modifier clicks to the browser.
- After in-app navigation (not the first load), `PageTransition` focuses the new page's `h1`. **Every page must render exactly one `h1`.** GamingPage uses a stable `sr-only` h1 because its visible heading changes with loading/playing state.
- App's route state is `{ page, slug }` (`parseLocation`/`locationPath`); `slug` is set for any path under `/blog/` or `/projects/`, even a malformed one (`/blog/not_found`, `/blog/a/b`), so it shows "Post not found" (or the projects list with nothing open) rather than falling back to home. `RouteLink to="blog" slug="…"` links a post; `onNavigate(page, slug)`.
- **Project links**: `/projects/<slug>` is the Projects page with that card open (`slug` in `src/data/projects.js`, which also holds all card copy). Opening a card calls `onNavigate('projects', slug, { replace: true })`: the URL changes with no history entry and no focus move. A direct visit scrolls to the card. A slug must not match a name under `public/projects/` (screenshots live there; a test checks).
- **About** (`/about`, `pages/AboutPage.jsx`) has `navDesktopOnly` in `routes.js`: its nav link shows from `md` up only. Six labels don't fit the phone pill (measured: they touch at 360px and overflow at 320px), so below `md` Home's icon row swaps its Contact icon (redundant there, Contact is in the pill) for an About icon. Its facts follow `public/Azaan_Resume.pdf`; update both together.
- `components/ErrorBoundary.jsx` wraps each page (in App) and each part of a Room wall (`compact`: football, gaming, each media shelf), so a render error stays local.
- `/gaming` and then `/interests` were folded into `/room`: `routes.room.aliases` maps them client-side and `netlify.toml` 301s them (`/gaming` → `/room#gaming`, `/interests` → `/room`). Keep the two in sync (a test checks every alias has a 301). App keeps `location.hash` when canonicalizing the path, and RoomPage scrolls to it (`/room#gaming`).
- `netlify.toml` lists SPA routes explicitly. **Do not reintroduce a `/*` → `/index.html` rewrite**: under `netlify dev` it rewrites Vite's `/src/*` and `/@vite/*` modules to HTML and the page goes blank. Adding a page means updating `routes.js`, App's `pages`, and `netlify.toml` (a test checks the rewrite exists). `netlify.toml` also sets security headers for every path, including a **Content-Security-Policy** (explained in comments there). Inline scripts are allowed by hash only: editing the theme script in `index.html` fails the build (and a unit test) until the hash in `netlify.toml` is updated; the build error prints the new one. `.gitattributes` keeps `index.html` LF on every checkout (`core.autocrlf=true` would make it CRLF and change the hash). `netlify dev` serves the CSP too, so React Fast Refresh's preamble is the first import in `main.jsx` (`@vitejs/plugin-react/preamble`) and `externalReactPreamble` in `vite.config.js` drops react()'s inline copy; without both, the dev page is blank ("can't detect preamble"). A new third-party host needs adding to `connect-src` (API calls from the browser) or `font-src`/`style-src`; images from any https host are allowed.
- Unknown paths: `public/404.html` in production (Vite's own fallback in dev).

---

## Blog (`pages/BlogPage.jsx`, `pages/BlogPostPage.jsx`, `src/posts/`)

- **Writing a post**: add `src/posts/<slug>.mdx`; the file name is the URL (`/blog/<slug>`, lowercase-kebab-case). Frontmatter `title`, `description`, `date` (YYYY-MM-DD, must be a real calendar date) are required, `draft: true` is optional. `src/lib/postMeta.js` validates them and **fails the build** (or dev reload) on a bad field. `hello-mdx.mdx` is a draft template showing every feature.
- **Post list** (`vite/blogPosts.js` → `virtual:blog-posts`, consumed by `lib/posts.js`): one entry per post with its frontmatter inlined (plus `readingMinutes`) and a lazy `import()` of the body, one chunk per post, prefetched on hover/focus in the index. **Don't go back to `import.meta.glob`**: a glob imports every file before any draft filter runs, so drafts were emitted as public chunks.
- **Drafts** show under `netlify dev` and Vitest (with a Draft badge). In a build they're left out of the virtual module, so they're never imported, prerendered, or chunked, and the plugin's `generateBundle` **fails the build** if any chunk still contains a draft (e.g. one imported directly). `tests/unit/blogPostsPlugin.test.js` runs real fixture builds to check both.
- The dev server reloads the list when a post is added, removed, or its frontmatter changes; body-only edits still hot-update.
- **Sections**: `postMeta.js` also lists each post's `#`/`##` headings (`headings: [{ id, text }]`, ids from `lib/headingId.js`) and fails the build if two share an id. Posts with three or more get an "In this post" list (`PostContents`), whose links scroll without changing the hash. `SectionHeading` (MdxElements) gives the rendered h2 the same id.
- **Code blocks** are highlighted at build time by `rehype-highlight` (`.hljs-*` spans, coloured by the `--code-*` tokens in `index.css`); no highlighter ships to the browser.
- **Components**: `lib/mdxComponents.js` maps markdown elements (`#` → h2, since the post title is the page's one h1; external links open in a new tab) and provides globals usable without an import (`<Callout title>`; implementations in `components/blog/MdxElements.jsx`). Interactive components (`components/blog/`, e.g. `SpringPlayground`) are imported by the post so they ship in its chunk. Prose styling is `.post-prose` in `index.css` (no typography plugin); header and body share a 42rem column.
- **SEO**: the prerender writes `dist/blog/<slug>.html` for every published post with its full text, `og:type` "article", and `BlogPosting` JSON-LD (`getPostMetadata`), and lists it in `rss.xml` (linked from the blog index and `index.html`) and `sitemap.xml`. `netlify.toml` rewrites `/blog` and `/blog/*` to `index.html`; unknown or malformed slugs render "Post not found" (a soft 404).
- **Nav breakpoint**: with six items the expanded nav is ~576px wide at `md` (measured when the third item was "Interests"; "Room" is shorter, so it only got narrower) (links use `md:px-4`) and ~624px from `lg` (`lg:px-5`), so it expands at `md` (768px), not `sm`; at 768px it clears the theme toggle by 32px. Re-measure if you add a nav item. On Home the pill sits at the bottom: from 1360px wide it shares that row with the status corners; narrower, it stacks above them only in windows at least 890px tall, and in shorter ones the corners are hidden instead (the stacked nav used to cover Home's link row). The `STATUS_*` constants in `Navigation.jsx` and the `.status-corner` media query in `index.css` must agree. Below `md` the Home link shows an "AK" monogram (the "Home" label stays as `sr-only` text, so the mobile accessible name is "AK Home", satisfying WCAG label-in-name; desktop is "Home". jsdom has no CSS, so tests see "AK Home") to give the 390px pill room.
- **Tests**: `tests/unit/posts.test.jsx` renders every real post and fails on an h1 or a compile error; `blog.test.jsx` mocks `lib/posts` for the routing flow.

---

## Netlify Functions

Modern (v2) functions: `export default async (req, context) => Response` plus `export const config = { path, rateLimit }`. Read env with `Netlify.env.get()`. Handler logic lives in `netlify/lib/*.js` and takes explicit params, so it can be unit-tested without the runtime.

| Path | Files | Behaviour |
|------|-------|-----------|
| `GET /api/steam?endpoint=` | `functions/steam-proxy.js`, `lib/steam.js` | Endpoints: profile, recent, games, level. Ignores `steamid`, clamps `count` to 1–20, builds URLs with `URLSearchParams`, 8s upstream timeout (504), never echoes upstream bodies. Cache: profile 60s, recent 10m, games 1h, level 1d, with `Netlify-Vary: query=endpoint|count|refresh`. Any `refresh` param → `no-store` (Refresh button; always reaches Steam). Fetch *and* body parse are both inside the try (bad JSON → 502, mid-body timeout → 504). `_metadata.timestamp` = when Steam was queried. `recent`/`games` add `art: { capsule, header }` to each game (profile: `gameart` for the current game) from the public `IStoreBrowseService/GetItems`: newer games keep their store art in hashed folders, so `steamPoster`/`steamHeader`'s fixed paths 404 for them (Nioh 3). The lookup has its own 3s timeout and is optional; the client (`steamArt` in `lib/posters.js`) falls back to the fixed paths. Platform limit 60/min/IP. |
| `POST /api/contact` | `functions/contact.js`, `lib/contact.js` | JSON only, same-origin only, ≤20 KB. Honeypot field `website` → fake 200. Validates with `src/lib/contactValidation.js` (shared with the form), then sends via Resend REST. Rate limiting is Netlify's platform limit only (5 per 3 min per IP, 429 before the function runs, no JSON body; ContactPage handles that). Upstash was removed: its database stopped resolving, and the old fail-open limiter had been hiding that. |
| `/.netlify/functions/weather` | `functions/weather.js` | Bellevue, WA; 15 min cache. |
| `GET /api/nfl-players` | `functions/nfl-players.js`, `lib/nflPlayers.js` | Sleeper player names for the fantasy lineups. Downloads Sleeper's ~15 MB `/players/nfl` (Sleeper asks for at most once a day) and returns `{ players: { id: [name, pos, team] } }` for active QB/RB/WR/TE/K + DEF (~3,200 players, ~35 KB gzipped). `Netlify-CDN-Cache-Control: durable, max-age=86400, stale-while-revalidate`; `Netlify-Vary: query=none` so query strings can't bypass the cache. No platform rate limit (both free rules are used). Requested by the browser only when a lineup is opened (`src/lib/nflPlayers.js`), then kept in `localStorage['nfl_players_v1']` for 24 h. Only the in-flight request promise is shared, and it's cleared once settled, so an open tab refetches after the TTL. |

Platform rate limits (`config.rateLimit`): the free plan allows **2 code-based rules per project**, and both are used (contact, steam-proxy). Netlify checks that rules are active during the deploy's post-processing stage, and they also apply to deploy previews. Enforcement can lag up to ~10s after a client crosses the threshold, so a fast burst can get a few extra requests through before 429s begin. Verified on deploy-preview-1: the 429 has an empty body.

Netlify Forms is **no longer used**: there is no hidden form in `index.html`. Delivery happens only inside the function, so the rate limit can't be bypassed.

Local testing: `CONTACT_FROM_EMAIL=Portfolio <onboarding@resend.dev>` only delivers to the Resend account's email (azaankhalfe@gmail.com), which is also `CONTACT_TO_EMAIL`. Every local submit sends a real email.

---

## Hooks

- **`useSteamData(endpoints)`**: `endpoints` must be a stable reference (module constant or `useMemo`). Returns `{ steamData, loading, refreshing, error, errors, partialFailure, lastUpdated, usingCache, refetch, formatPlaytime, ... }`. Per-endpoint localStorage cache TTLs mirror the proxy. If everything is fresh in cache, the first render skips the network. `refetch()` adds a unique `refresh=<nonce>` and `cache: 'no-store'`. (`cache: 'reload'` alone was not enough, because it skips the browser cache but not Netlify's CDN.) `lastUpdated` is the oldest server `_metadata.timestamp` on screen, not the client's receive time, and the localStorage TTLs are measured from it too. Requests abort on unmount and time out after 10s. Failed endpoints keep previously shown data and are reported in `errors`.
- **`useDarkMode()`**: `{ theme, resolvedTheme, setTheme }`. System preference comes from `useSyncExternalStore(matchMedia)`. The stored key `v8-theme` is also read by the inline script in `index.html` to avoid a flash; keep them in sync.
- **`useWeather()`**: cached 15 min; aborts on unmount; fails silently.

ESLint uses `eslint-plugin-react-hooks` 7, which includes the React Compiler rules. Calling `setState` synchronously in an effect body is an error, so derive values or set state in callbacks instead.

---

## Room (`/room`, `pages/RoomPage.jsx`, `components/room/`, `components/interests/`)

The Interests page and the Room are one page: the interests are what's on the room's walls. It's in the nav as "Room" (Interests' old slot). Home also links to it ("Step into my room").

- **Two ways to see it.** The flat page (`RoomFlat.jsx`, every screen size, and what the prerender writes) is a map (the isometric drawing plus a `nav` of the four walls; the drawing's markers repeat the list for pointers, so they're `aria-hidden` and out of the Tab order) and then one section per wall. **Step inside** (from 1024px) swaps the sections for the CSS 3D room (`RoomInside.jsx`, 1600x700 walls, drag/buttons/Tab to turn). Everything Inside is also on the flat page; a test opens every object from it. The map fills the first screen, so `ScrollCue.jsx` (rendered by `RoomTour` while the tour is closed, so they never share the bottom of a phone screen) shows a "Scroll to the walls" pill until the visitor scrolls or the first wall is in view, then stays gone for the page load. Like the map's markers it's `aria-hidden` and out of the Tab order.
- **Walls**, in `WALLS` order (which numbers them, orders the page, and places them Inside): **01 TV** (`screen`: Fantasy football, Gaming, the console strip), **02 Shelf** (keepsakes and books strip, then Movies/Shows/Anime, each only when its list in `interests.json` is non-empty), **03 Desk** (desk objects, "See all projects"), **04 Window** (Kerry Park photos, about and contact links). Each wall is an h2 (`WallSection`: kicker says what's there, heading is wordplay: "Screen time.", "Shelf life."); its parts are h3s (`interests/Section.jsx`) and their shelves h4s (`PosterShelf level`). Section ids (`football`, `gaming`, `movies`, …) are kept so old `/interests#…` links land. The map scrolls with `scrollIntoView` and **doesn't change the hash**: a hash change fires `popstate`, which App treats as navigation.
- **Deep links to a card.** `/room#<object id>` (e.g. `/room#ddia`) opens with that object's card up and its wall scrolled into place behind it; closing the card drops the hash (`replaceState`, so no `popstate`). Object ids must never equal an element id on the page (a test checks), so a hash is either a section or an object. Links pass `hash` to `RouteLink` / `onNavigate(page, slug, { hash })`.
- **Currently reading** (Home's bottom-left corner, `StatusCorner.jsx`): `status.json` names the book by id (`reading: { book, progress }`); title and authors come from `BOOKS` in `room.js` (as `CURRENT_READ`), and the corner links to its card (`/room#<id>`), which gets a "Currently reading" kicker and a Progress fact. Changing book = change `reading.book` (a test checks it's in `BOOKS`).
- **One card for everything.** All content is in `src/data/room.js`: the walls, every clickable object (Azaan's own line, facts, `stage`), and the six secrets. Every poster opens an `InspectCard` too: `mediaObject(list, entry)` and `gameObject(game)` build one from an `interests.json` entry (or a Steam game), with the rating, review, hours, and an outbound `href` (TMDB, Steam store, IGDB). A shelf object with a `source` key (`movies:tmdb:155`, `games:igdb:1078`, `games:steam:1245620`) **is** that entry's card, so the trilogy and Galaxy 2 secrets work from the shelves, a console's game list, or Steam's recently played alike. Those objects are left out of the shelf strip (`onlyOwn`), since their posters are on the page. A test checks every `source` matches an entry.

### Interests: football, gaming, poster shelves

- **Sleeper** (`lib/sleeper.js`, `hooks/useSleeper.js`): the user ID is hard-coded; the league is found by name (`SLEEPER_LEAGUE_NAME`) for `state.league_season`, because keeper leagues get a new `league_id` each season. Polls every 3 min while the tab is visible; the last good result is kept in `localStorage['sleeper_summary_v3']`. **Only the owner's team is ever named**; opponents are a score only (some league team names aren't portfolio-safe). The league name, ID, and Sleeper link are deliberately left out of the summary (not just hidden), so the league can't be found from the page. Game state per player comes from Sleeper's **undocumented** `api.sleeper.app/schedule/nfl/{regular|post}/{season}` (CORS `*`, 10-min cache): 0 points before kickoff shows "Yet to play", a live game gets a pulsing dot, no game is "Bye". It has its own 4 s timeout (`SCHEDULE_TIMEOUT_MS`) so it can never hold back scores; if it fails or times out, `gameStatus` is null and rows just show points. Headshots come from Sleeper's **undocumented** image CDN (`sleepercdn.com/content/nfl/players/thumb/{id}.jpg`; team logos for DEF), fall back to initials, and render only once the name list has loaded. "Show lineups" expands both starting lineups (`buildLineup` pairs non-bench `roster_positions` with `starters`/`starters_points`). The league has median games on, so the record has two results per week. `matchupResult(matchup)` returns won/lost/tied only once **every** game in the week's schedule is `complete` (null without the schedule, so a Thursday lead never counts). It's head-to-head only and is derived in the component, so the cache shape is unchanged. A win gets a stamped "Won" badge, plus confetti from the score (`VictoryBurst.jsx`) the first time the card is 40% on screen. It plays once per week per page load: a `useSyncExternalStore` map of season-week → `playing` | `done`, so a result that drops out and recovers (e.g. a schedule fetch failing) doesn't replay it. Leaving mid-burst replays it on return. There's no confetti under reduced motion. Animations that mount after a page's first render need their own `<AnimatePresence>` (the burst and badge have one): App's `initial={false}` applies to every motion element in the page on a direct visit.
- **Gaming**: `useSteamData(['profile', 'recent', 'games'])`. Most Played = top 6 by `playtime_forever`. Favorites come from `interests.games`: Steam entries (`appid`) get live hours from the library; others use the `hours` typed into the file.
- **Poster carousels** (`PosterShelf rotate` → `PosterCarousel.jsx`, math in `lib/carousel.js`): rows with ≥ 7 posters are a native horizontal scroll container (scrollbar hidden) that an rAF loop advances ~30 px/s. The list renders 3×; position stays within the middle copy and wraps by one copy width. The outer copies scroll into view, so they must stay **clickable**: `aria-hidden` on the list plus `tabIndex=-1` on their links via `CarouselCopyContext` (never `inert`). While focus is inside the row (`viewport.contains(document.activeElement)`, not focusin/focusout events, which don't always fire) the row neither moves nor wraps, so a focused poster can't jump offscreen. Speed eases to 0 on hover, focus, drag, touch (resumes 2 s after), or offscreen. Mouse drag uses pointer events (capture only after 5 px, so clicks still reach links; the click ending a drag is swallowed); touch/trackpad use native scrolling. The hairline rail is a custom scrollbar that wraps like the loop, with a `07 / 23` counter. "Show all" swaps to the grid (WCAG 2.2.2). Reduced motion: no auto-scroll, drag and rail still work. Prefer this over a carousel library (GSAP/Embla/Splide/Swiper were considered; native scroll gives trackpad, momentum, and focus scrolling for free).
- **PosterCard**: 2:3 frame; image → `fallbackSrc` (letterboxed) → text tile. Steam portrait art is `library_600x900.jpg`, falling back to `header.jpg`. With `onOpen`, a plain click opens the poster's card; `href` (TMDB/Steam/IGDB) still takes modifier and middle clicks, like RouteLink.
- **`npm run add`** (`scripts/add.js`, lookups in `scripts/lib/catalog.js`): needs `TMDB_API_KEY`, `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` in `.env` (local only, not Netlify). Entries display in file order (the script prepends; reorder by hand). Re-adding moves an entry to the front and keeps its rating/review. Ratings are 0.5–5 in half steps. Pass `--pick N` when not in a TTY.
- Attribution: the TMDB notice shows at the bottom of /room when any media shelf renders; the IGDB credit shows under Favorites when a non-Steam game is listed. Cards print their own credit.


### Cards, 3D, and secrets

- **Cards** (`InspectCard.jsx`) are a `<dialog>`. Stages: `model` (a .glb in `public/room/models`), `pc` (built in code, `stages/pcScene.js`, "Pull it apart"), `photos` (Azaan's own photos, background removed: the helmet in `public/room/helmet`, the cap in `public/room/cap`; a photo stage with a `model` gets a "Turn it in 3D" switch, as the cap does), `clip`, `poster` (TMDB/IGDB, or a book cover in `public/room/books`). Books (`book: true` in `room.js`) stand on the Inside shelf as drawn spines; they have no `line` yet. three.js loads only via `import()` from `stages/ModelStage.jsx`; `vite.config.js` keeps it out of the vendor chunk.
- **Art and licences**: room drawings are generic shapes; never draw or model brand logos or game/film characters. The helmet and cap on the Inside shelf are the same photo cutouts the cards use. Every .glb is CC BY 4.0 from Sketchfab, recoloured with logos removed; `src/data/modelCredits.json` holds author, source, licence, and changes, the card prints it, and a test checks every model has one.
- **Secrets** (`lib/roomSecrets.js`, a `useSyncExternalStore` store in `localStorage['room_secrets_v1']`): a console card opened or switched on, the window photo swapped, a model turned 360° by hand, all three Dark Knight trilogy cards opened, the Galaxy 2 cover tapped 3x, the cheat code. Finishing all six POSTs once to `/api/finishers` (flag in `localStorage['room_finished_v1']`).
- **`/api/finishers`** (`functions/finishers.js`, `lib/finishers.js`): one count in Netlify Blobs (store `room`, conditional writes with retry). No platform rate limit (both free rules are used): one counted finish per IP per UTC day, keyed by a salted SHA-256 (`FINISHERS_SALT` env, optional), never the IP.
- **Window** shows Azaan's Kerry Park photos as shot (night photos, so no fake daylight tint), 3:2 crops of the full-size originals at 800–2400 px: the skyline, the holiday-lights shot (first in December), and a close-up of the Needle. Clicking shows the next one (the window secret). The caption has Seattle's time (`lib/seattleTime.js`) and Bellevue's weather (`useWeather`).
- **TV (Inside)** shows Steam's current game and the last three played (`RecentlyPlayed`), plus this week's Sleeper score (`ScoreBug`); the flat page has the full Gaming and Fantasy parts instead. Clicking a console switches it on: the TV pops up its games from `interests.json` (`GameShelf`), with a button to open the console's card. The PC's card lists its games too (`games: { platforms: ['steam', 'pc'], label }` in `room.js`); it has no `platform`, so it isn't a console for the secret or the TV.

## Contact page

- Fields `name`, `email`, `message` (+ hidden honeypot `website`).
- State (draft, status, error, server errors) lives in `src/lib/contactForm.js`, a module-level `useSyncExternalStore` store, **not** in ContactPage. The page unmounts on navigation while a send can still be in flight, so `submitContact` itself clears the draft on success, but only if the draft still equals what was sent (edits made while sending are kept). On return, the page shows the in-flight "Sending…" or the "sent" result.
- Drafts are mirrored to `sessionStorage['contact-draft']` (survive reload). Tests call `resetContactForm()` in `beforeEach`.
- Server field errors (`{ errors }` in a 400) are merged into the client errors.

---

## Theming

CSS variables in `src/index.css` (`:root` / `.dark`): `--color-bg`, `--color-surface`, `--color-surface-elevated`, `--color-text`, `--color-text-secondary`, `--color-accent` (#b04e32 / #e07a5f), `--color-border`, `--shadow-*`. Use `var(--color-*)` rather than Tailwind colour classes. Light-mode secondary text and accent are tuned to just clear 4.5:1 on `--color-bg`, including `--color-bg` text on an accent button. Re-check contrast before lightening them. `.dark` also sets `color-scheme`; `useDarkMode` points the `theme-color` metas at the resolved `--color-bg`. Helpers: `.hover-accent`, `.hover-text`, `.hover-accent-bg` (hover-gated to `(hover: hover) and (pointer: fine)`, as are Tailwind `hover:` variants via `hoverOnlyWhenSupported`), `.press` (primary-button press scale), `.hit-area` (44px tap target around a smaller visual), `.grain-overlay`, `.skip-link`. Font sizes come from the `--text-*` clamp tokens in `:root`. Don't write new bare-`vw` clamps.

**Page conventions** (keep these consistent across pages):
- Every page wraps its content in `.page-shell` (1080px max, 1.5rem gutters), so the left edge lines up everywhere.
- Page titles (`h1`) use `display-heading page-title`. Two display voices only: heavy Space Grotesk for the name on Home, Cormorant for every page and section title.
- Small labels above headings use `components/Kicker.jsx` ("── LET'S WORK TOGETHER"; with `number` on long pages: "01 ── FOOTBALL AND GAMES"). **A kicker must add something the heading doesn't say** (what a playful heading is about, or why the page exists). Don't repeat the nav label or the heading, and don't stack labels (a single-shelf section has no shelf title). Room wall numbers come from the `WALLS` order and are shared with the map, the 3D view, and its wall labels.

---

## Testing

- `tests/setup.js` sets `MotionGlobalConfig.skipAnimations`, stubs `matchMedia`/`ResizeObserver`, and clears storage and the URL before each test.
- Stub network calls with `vi.stubGlobal('fetch', ...)`; it is reset automatically.
- `tests/live/` is never run by `npm test` or CI. Use `npm run test:live`.

---

## Key Patterns

1. `netlify dev` for local development.
2. Import from `motion/react`, not `framer-motion`.
3. `hasPlayedIntro` (module-level, HomePage) prevents replaying the intro animation.
4. `MotionConfig reducedMotion="user"` handles reduced motion globally; Navigation also jumps its spring.
5. The build puts `node_modules` code in its own `vendor` chunk (React and Motion change rarely, so it stays cached across deploys); app code is the `index` chunk.
6. Keep the dependency list lean. `clsx`, `tailwind-merge`, `tailwindcss-animate`, `node-fetch`, `dotenv`, `@upstash/*`, and shadcn config were removed.

## Known follow-ups

- Tailwind 4 migration (the only remaining `npm audit` findings are dev-only and come from Tailwind 3's `chokidar`/`micromatch` → `braces`).
- motion 14 and further lucide upgrades: check changelogs first.
