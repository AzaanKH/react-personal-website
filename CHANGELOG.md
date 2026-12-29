# Changelog - React Portfolio Project

All notable changes and improvements to this project are documented in this file.

---

## [Unreleased] - Tailwind 4, Motion 14, live reading status, sun and game day

### Changed
- The notebook on the ottoman is "About & blog": the camera goes to it, it opens, and its page turns between About and the latest posts. `/#blog` links to the posts in it.
- Home and the Room are one page. The room is Home, each of the five projects has its own screen in it, and the list beside it leads with them. The PC, keyboard, controller and headset moved to the TV under "My setup". `/room` and its links go to the same places on Home. On phones the room is a little shorter, so all five projects show on a tall phone without scrolling.

### Added
- The iOS Safari workflow: checks the built site in real iPhone Safari, in the iOS Simulator on one of GitHub's Macs. Started by hand.
- Sunrise and sunset: the window caption counts down to the next one, Home's weather icon turns to a moon after dark, and the lamp in the 3D room comes on after sunset. Same Open-Meteo call, two more fields.
- Seahawks games, from the Sleeper schedule already used for fantasy: in the season Home's status reads "Waiting for the next Seahawks game", and "Watching the Seahawks game" while one is on; on game day the cap on the shelf glows, with a "Game day" / "Game on" card.
- The books on the shelf have their own lines.
- Home's "currently reading" corner and the book cards in /room follow Hardcover: `/api/reading` asks for the book marked Currently Reading (CDN-cached for an hour) and progress comes from the page logged there. A book that isn't on the shelf links to Hardcover. `status.json` remains the fallback.

### Changed
- The phone menu works as soon as the page shows, instead of once React has started.
- Home downloads about 240 KB less: the Draft Assistant's full screenshots wait until someone points at it or opens it, and its screen shows a small copy until then.
- Faster first load: each page's own styles are in its HTML, both fonts come from this site instead of Google, the shelf uses small copies of the cap and helmet, Home's second screenshot waits, and pictures, models and fonts are cached.
- Tailwind CSS 3.4 → 4.3 via `@tailwindcss/vite`. `tailwind.config.js` and `postcss.config.js` are gone; the theme and the v3 behaviours the site relies on (class-based dark mode, hover only on fine pointers, gray-200 borders, pointer cursor on buttons) are at the top of `src/index.css`. Renamed utilities updated (`flex-shrink-0` → `shrink-0`, `rounded` → `rounded-sm`, `outline-none` → `outline-hidden`, `backdrop-blur-sm` → `backdrop-blur-xs`, …).
- The 3D room draws once for changes that land together, such as posters arriving or Home setting its screens, instead of once for each.
- Smaller pictures in small places: console-game covers (not on wide phones), newer Steam games' shelf tiles and the stills on /projects download a copy near the size they're shown at, about a third of the bytes. A game's card still loads the large cover on sharp screens.
- Motion 12 → 14 (no API changes needed: the removed APIs were internal, and `@emotion/is-prop-valid` was never used).
- `npm audit`: 0 findings (was 6, all dev-only: Vite, jsdom's undici, zod, cross-spawn, source-map-js, postcss-selector-parser).

### Fixed
- A connection that drops while a page loads no longer leaves it dead until a manual reload: once the site answers, a lost stylesheet is put back in place, and a lost script reloads the page once, unless someone is writing in the contact form.
- Text typed into the contact form before the app starts is kept, with the cursor and the scroll where they were.
- Layout shift (measured on Slow 4G with the cache off, at phone and desktop widths): page titles no longer drop 4px when the italic font arrives (it's preloaded, and both fonts have metric-matched fallbacks); contact errors no longer push the form and Send button down; the Send button and Show/Hide toggles keep one width as their labels change; fantasy lineup rows no longer grow when player names load; Home's weather line no longer moves when the temperature arrives; the NotchRouter demo's caption bar no longer wraps on phones.
- PC games in the Room: a returning visitor sees the shelves saved last time at once, with their date, while new data loads.
- Contact's Send button keeps its press scale on mouse devices (in Tailwind 4 the hover scale utility would have overridden `.press`).
- Turning a small tablet, or resizing a window, across the Room's phone breakpoint keeps the 3D room instead of building it again behind the loading lamp.
- After the first, 3D cards in the Room open without a stall: they share one WebGL renderer instead of each setting up its own.
- Room cards are centred again (Tailwind 4's preflight had zeroed the dialog's auto margin).
- Worst-case data (dev-only switch, `?data=worst`): a long Hardcover title or author list no longer pushes the reading corner under the nav (title two lines, authors one); the two corners no longer overlap at 640px; translators are no longer listed as authors; a failed weather request no longer leaves a gap in the weather line; the progress bar keeps a usable width under a short title; room object cards in a row share one height; spine labels are kept to 30 characters by a test.

---

## [Unreleased] - Crawlable pages, project links, About

### Added
- Every page, published post, and project is prerendered to real HTML at build time (not just its head tags), so crawlers and link previews that don't run JavaScript see the content. The build also writes `sitemap.xml` and `rss.xml`, and `robots.txt` points at the sitemap.
- Project links: `/projects/<slug>` opens the Projects page with that case study expanded and has its own title and share preview. Opening a card updates the address.
- About page (`/about`): experience, education, and skills, following the résumé. It's in the nav from tablet width up; on phones, where a sixth label doesn't fit the pill, Home's icon row links to it instead.
- Each blog post gets its own share image (title, date, reading time), drawn at build time.
- Blog posts: an "In this post" section list on longer posts, build-time syntax highlighting for code blocks, and an RSS link on the blog index.
- Error boundaries around each page and each Interests section, so a render error stays local instead of blanking the app.
- Security headers on every response, including a Content-Security-Policy (scripts from this site only, the inline theme script by hash). Checked in a browser against every page with no violations.

### Changed
- Posts are marked up as articles (`og:type`, `BlogPosting` JSON-LD); other pages no longer inherit the home page's profile data.
- Site description and Projects intro now describe the work (developer tools, intelligent systems, web) instead of "React" and the page layout.
- Paxos project card rewritten from the DSLabs lab's public spec and test suite (27 tests, 3- and 5-server clusters, 20% message loss, 2-second wait bound), replacing figures that couldn't be sourced; links the lab spec, since the coursework itself can't be published.
- React and Motion ship as a separate `vendor` file, so content updates don't make returning visitors re-download them.
- `public/404.html` uses the current accent and secondary colours. README project structure brought up to date.

### Fixed
- Home: at window widths between 640 and 1279px and heights between 721 and ~890px (tablet landscape, small laptop windows), the nav pill covered the GitHub/LinkedIn/Résumé row. The status corners now hide in those windows and the nav stays at the bottom.

---

## [Unreleased] - Interests page

### Changed
- Project details: "Case Study" and "Implementation Proof" said the same things twice, so they're now one case study (Problem → Build → Result, plus Status), shown as a timeline with the key build decisions as bullets under Build. The architecture is an interactive diagram: select any part to light the path up to it and read what it does, or "Trace" the whole flow step by step, each step held long enough to read (6–14 s, by length). Every step also shows a worked example (e.g. DevEnv listing venvs, the draft assistant at pick 2.06, a Week 18 RB start/sit, a Paxos round across a 7 / 5 split) printed line by line. A packet runs along the connector into the selected part: one pass on selection, looping only while tracing, so a paused diagram is still. The draft assistant's lanes now show its real sync paths (Sleeper and Yahoo via local server polling, ESPN via Chrome extension observations), and DevEnv's Pydantic claim is limited to its read/query tools.
- Project links: projects can have a live demo (a filled "Live demo" button) next to "Source", and each link's accessible name includes the project. The Fantasy Draft Assistant links its hosted preview demo, and its status now says the demo runs mock drafts while provider sync stays local.
- Removed the terracotta glow that followed the cursor on the Home page.
- Fantasy Draft Assistant project card (copy, facts, and status from its portfolio handoff). The card shows a readable crop of the draft board around My Team; the expanded notes show the full board and the Assistant comparison at full width, each opening at full size. Image projects support a caption, crop position, and gallery.
- Lineup rows show player headshots (team logos for defenses) from Sleeper's image CDN, loaded only when lineups are opened, with initials as a fallback.
- Projects panels fill their cards: DevEnv is a terminal session (each command with its output, a status bar, a blinking cursor), and Paxos is a quorum diagram (7-node majority vs 5-node minority across a partition, with one Paxos round stepping through its phases). The stock red/amber/green window dots are now neutral.
- Consistent pages: one width (`.page-shell`, 1080px), one page-title size, and one label style (`Kicker`) everywhere. Labels now only appear where they add meaning; Interests sections are numbered (01–05) to match their jump links.

### Added
- Blog (`/blog`, `/blog/<slug>`) written in MDX: posts are `src/posts/*.mdx` with frontmatter (title, description, date, draft), can import live React components, and each loads as its own chunk. Posts get prerendered social/SEO tags, reading time, and a "Blog" nav item. Includes a draft template post with an interactive spring playground.
- `/interests` page (replaces `/gaming`, which now 301s to `/interests#gaming`): fantasy football, gaming, movies, shows, and anime.
- Sleeper card: record, rank, points for, and this week's score, fetched directly from Sleeper in the browser. Only my team is named and the league isn't identified or linked. "Show lineups" expands both starting lineups, with player names from a new day-cached `/api/nfl-players` function. Refreshes every 3 minutes while visible and keeps the last good result.
- Movies, shows, anime, and favorite games are endless poster carousels: slow auto-scroll that eases to a stop on hover, mouse drag, trackpad/touch scrolling, a hairline scrollbar with a position counter, and "Show all" for the full grid.
- Lineups show "Yet to play", a live indicator, or "Bye" instead of a misleading 0.00, using Sleeper's NFL schedule. Player names are cached in the browser for a day.
- Gaming: live Steam status, Recently Played and Most Played poster shelves, and a Favorites shelf across Steam, PlayStation, and Switch.
- `npm run add`: looks up a movie, show, anime (TMDB) or game (Steam store / IGDB), lets you pick the match, and saves its poster ID, rating, and review to `src/data/interests.json`. Keys are local-only.

---

## [3.0.0] - 2026-10-04 - Security, tooling, and accessibility overhaul

### Security
- Steam proxy (`/api/steam`) now always uses the configured `STEAM_ID`, ignores `steamid`, clamps `count`, encodes parameters, times out upstream calls, and has a Netlify platform rate limit.
- Contact form now posts to a `/api/contact` function that validates and sends via Resend, behind Netlify's platform per-IP rate limit. Netlify Forms, `rate-check`, and Upstash were removed (the Upstash database no longer existed, and the old check let everything through when it failed), so the limit can't be bypassed.
- CI no longer writes Steam secrets to `.env.test` or lists that file for artifact upload (upload-artifact v4 skips dotfiles, so no leak was established), and it now needs no secrets at all.
- Production source maps are no longer published.

### Tooling
- Node 24 (Netlify, CI, `.nvmrc`); React 19.3; Vite 8 + `@vitejs/plugin-react` 6; ESLint React Compiler rules (`react-hooks` 7); lucide-react 1.x; motion 12.43.
- Removed unused `clsx`, `tailwind-merge`, `tailwindcss-animate`, `node-fetch`, `dotenv`, `http-proxy-middleware`, shadcn `components.json`.
- `npm audit`: 21 findings down to 5 (all dev-only, via Tailwind 3; 0 in production deps).
- `npm run build` is just `vite build`. Added `npm test` (Vitest, 88 tests), `npm run check`, and a separate `npm run test:live`.

### Fixes
- `netlify dev` no longer serves a blank page: SPA routes are now explicit instead of a `/*` rewrite that captured Vite's modules. Unknown URLs return a real 404.
- Steam "Refresh" really refetches: it sends a unique `refresh` param (part of Netlify's CDN cache key, answered `no-store`) instead of relying on `cache: 'reload'`, which only skips the browser cache. "Updated" comes from the server's `_metadata.timestamp`, so a CDN hit shows its true age. Partial failures are surfaced; requests abort on unmount; the profile cache was shortened from 30 min to 60 s.
- The Steam proxy's body parsing is inside its error handling: a non-JSON body or a timeout mid-body returns a JSON 502/504 instead of throwing.
- No light flash for dark-mode visitors on load.

### Accessibility & SEO
- Navigation uses real links; skip link; focus moves to the new page's `h1`; every page has an `h1`.
- Per-page `<title>`, description, canonical, and Open Graph/Twitter tags, prerendered at build time into `projects.html`, `gaming.html`, `contact.html` so crawlers that don't run JavaScript see them too.
- Contact drafts persist across page switches. Draft and send state live in a store outside the page, so a send that finishes after you navigate away clears the draft and shows "sent" on return, rather than offering the same message again.

### Content
- Prominent "View projects" link on Home.
- Project screenshot served as an optimized local WebP (176 KB → 11 KB) and lazy-loaded.
- Manifest gains 192px and maskable icons.

---

## [2.0.0] - 2025-01-11 - Major Refactoring & Optimization

### 🎯 Overview
Comprehensive code review, refactoring, and optimization phase. Reduced bundle size by ~500KB, improved performance, added error handling, and implemented caching.

---

### ✅ Added

#### **SEO & Meta Tags**
- Added comprehensive SEO meta tags to `index.html`
- Open Graph tags for better social media sharing
- Twitter Card tags for rich previews
- Canonical URL and theme color meta tags
- Keywords and description for better search engine visibility

#### **Global Error Boundary**
- Created `ErrorBoundary.jsx` component for graceful error handling
- Animated error UI with Framer Motion
- Development mode shows detailed error stack traces
- Production mode shows user-friendly error messages
- "Try Again" and "Go Home" recovery actions

#### **localStorage Caching System**
- Implemented `stale-while-revalidate` caching strategy for Steam data
- 5-minute TTL (Time To Live) for cache entries
- Instant load from cache while fetching fresh data in background
- Automatic cache expiration and cleanup
- Fallback to cached data if API fails
- New `usingCache` and `clearCache` exports from useSteamData hook

#### **Request Timeout**
- Added 10-second timeout for all Steam API requests
- AbortController implementation to prevent hanging requests
- Better error handling for timeout scenarios

#### **Environment Template**
- Created `.env.example` file with comprehensive setup instructions
- Detailed comments for each environment variable
- Security notes and best practices
- Setup steps for new developers

---

### 🗑️ Removed

#### **Unused Dependencies** (-484 packages, ~500KB bundle size reduction)
- `@emotion/react` (Material UI dependency)
- `@emotion/styled` (Material UI dependency)
- `@mui/icons-material` (replaced by lucide-react)
- `@mui/material` (not actively used)
- `react-bootstrap` (using shadcn/ui instead)
- `react-spring` (using framer-motion instead)

#### **Unused Component Files** (moved to `archive/unused-components/`)
- `About.jsx` (replaced by BentoAboutEnhanced.jsx)
- `ContactForm.jsx` (replaced by ContactFormShadcn.jsx)
- `ContactForm.css`
- `BentoAbout.jsx` (replaced by BentoAboutEnhanced.jsx)
- `BentoAboutShadcn.jsx` (not used)
- `Projects.jsx` (replaced by ProjectsShadcn.jsx)
- `HeaderShadcn.jsx` (not used)
- `NavbarShadcn.jsx` (not used)
- `SteamSection.jsx` (integrated into Bento card)
- `SteamStatsDashboard.jsx` (not currently used)

#### **Test Scripts** (moved to `archive/test-scripts/`)
- `debug-steam.js`
- `dev-proxy.js`
- `dev-with-tests.js`
- `quick-steam-test.js`
- `test-server.js`
- `test-steam-function.js`

#### **Self-Dependency**
- Removed `"my-portfolio": "file:"` from package.json

---

### 🔧 Fixed

#### **Debug Logging**
- Commented out production console.log in `SteamBentoCard.jsx`
- Can be uncommented for debugging when needed

#### **Package Structure**
- Fixed self-referencing dependency issue
- Cleaned up package.json structure

---

### 📚 Documentation

#### **New Files**
- `CODE_REVIEW.md` - Comprehensive code review findings and recommendations
- `.env.example` - Environment variables template
- `CHANGELOG.md` - This file

#### **Updated Files**
- `CLAUDE.md` - Expanded with complete project architecture
- `README.md` - Rewritten with comprehensive setup instructions
- Enhanced inline code comments across multiple files

---

### 📊 Performance Improvements

#### **Bundle Size**
- **Before:** ~950KB (with unused dependencies)
- **After:** ~450KB
- **Reduction:** 500KB (52.6% reduction)

#### **Load Time Improvements**
- Steam data now loads instantly from cache
- Background revalidation ensures fresh data
- Timeout prevents hanging requests
- Better error handling with fallbacks

#### **Code Quality**
- Removed 10 unused component files
- Removed 484 unused npm packages
- Better separation of concerns
- Improved error boundaries

---

### 🏗️ Architecture Changes

#### **Component Structure**
```
Before: 
- Multiple component variants (About, BentoAbout, BentoAboutShadcn, etc.)
- Scattered test scripts in root

After:
- Single active component per feature
- Unused files archived for reference
- Clean root directory
- Organized structure
```

#### **Caching Layer**
```
Before:
Steam API → React Component
(No caching, slow loads, no offline support)

After:
Steam API → localStorage Cache → React Component
(Instant loads, stale-while-revalidate, offline support)
```

#### **Error Handling**
```
Before:
- No global error boundary
- Errors could crash entire app

After:
- ErrorBoundary component catches all errors
- Graceful degradation
- User-friendly error messages
```

---

### 🔄 Migration Guide

#### **For Developers Working on This Project**

**1. Environment Setup:**
```bash
# Copy the new environment template
cp .env.example .env

# Fill in your actual API keys
# Then proceed with normal setup
npm install
```

**2. Removed Dependencies:**
If you were using any of these, they've been removed:
- Material UI → Use shadcn/ui components instead
- react-bootstrap → Use Tailwind CSS utilities
- react-spring → Use framer-motion for animations

**3. Component Changes:**
- Use `BentoAboutEnhanced.jsx` instead of `About.jsx`
- Use `ContactFormShadcn.jsx` instead of `ContactForm.jsx`
- Use `ProjectsShadcn.jsx` instead of `Projects.jsx`

**4. Steam Hook Updates:**
```javascript
// New cache-related exports available:
const { 
  steamData, 
  loading, 
  error,
  usingCache,    // NEW: boolean indicating if showing cached data
  clearCache     // NEW: function to clear all Steam cache
} = useSteamData(['profile', 'recent']);
```

---

### 🎯 Next Steps (Roadmap)

#### **High Priority**
- [ ] Add unit tests for hooks
- [ ] Implement service worker for PWA
- [ ] Add analytics tracking

#### **Medium Priority**
- [ ] Migrate to TypeScript gradually
- [ ] Add Lighthouse CI to deployment pipeline
- [ ] Implement image optimization (WebP)

#### **Low Priority**
- [ ] Add blog section
- [ ] Implement dark mode animations
- [ ] Add more Steam statistics

---

### 📝 Notes

**Breaking Changes:**
- None. All changes are backward compatible for end users.
- Developers should update their local environments with new .env.example template.

**Deprecations:**
- Unused component files are archived, not deleted
- Can be restored from `archive/` if needed

**Security:**
- No security vulnerabilities introduced
- Improved error handling reduces information leakage
- Environment variables properly documented

---

## [1.0.0] - 2024-08-XX - Initial Release

### ✅ Initial Features
- React 18 with Vite setup
- Steam API integration
- Dark/Light theme toggle
- Bento grid layout
- Contact form with EmailJS
- Netlify Functions for backend
- Responsive design
- Framer Motion animations

---

**Legend:**
- ✅ Added
- 🔧 Fixed
- 🗑️ Removed
- 📚 Documentation
- 🔄 Changed
- ⚠️ Deprecated
- 🔒 Security

