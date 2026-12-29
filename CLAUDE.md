# Portfolio

A React single-page app with a hand-rolled router and a 3D room, on Netlify. React 19, Vite 8, Tailwind 4 (no config file), Motion 14, three.js, MDX 3, Vitest 5, Playwright. Node 24.

## Commands

```bash
netlify dev        # http://localhost:8888. Not `npm run dev`: that starts Vite alone, so every /api call fails
npm run check      # lint + unit tests + build; run before committing
npm run verify     # check + the browser suite, then lists the manual checks this change needs
npm run verify -- --changed   # mid-change: only the browser specs covering the changed files
npm run test:e2e -- room.spec.js -g "deep link"   # one browser test; builds first if dist/ is old
npm run shots      # screenshots of every page, light and dark
npm run looks -- "home anime"   # Home and its projects in each style and sky, filtered
npm run health     # every known weak spot: machine, project, packages, live services, CI
npm run phone      # serve a build on the LAN for a real phone
npm run ios        # checks in real iPhone Safari, on GitHub: gh workflow run ios.yml --ref <branch>
npm run test:live  # health's live group: every service the site uses (TEST_BASE_URL to override)
npm run add -- movie "Dune: Part Two" 2024   # also show|anime|game
```

Before calling a change done, run `npm run verify` and follow `.claude/skills/verify/SKILL.md`. The browser suite can't reproduce iOS Safari, so changes to layout, motion, focus or the header also need the iOS Safari workflow, and the Simulator or a real phone for what it can't see.

## Area guides

Claude Code loads these when you open a matching file. Other agents: read the one for the area you're changing.

| File | Covers |
|------|--------|
| `.claude/rules/routing.md` | Routes, prerendering, history, header, `netlify.toml`, CSP |
| `.claude/rules/home-projects.md` | Home, the project pages, their pictures |
| `.claude/rules/blog.md` | Posts, drafts, the reading rail |
| `.claude/rules/room.md` | The room (which is Home), the 3D scene, cards, secrets |
| `.claude/rules/interests.md` | Fantasy football, Steam, poster shelves |
| `.claude/rules/functions.md` | Netlify Functions, rate limits, the contact form |
| `.claude/rules/styling.md` | Colours, fonts, themes, mobile CSS, Tailwind 4 traps |

## Rules for every change

- **Every page renders exactly one `h1`** and must work without `window`: it is prerendered at build time, and a page that throws there fails the build. Guard browser access, keep it in effects, and give `useSyncExternalStore` a server snapshot.
- **Adding a page** means updating `src/lib/routes.js`, `pages` in `src/App.jsx`, and `netlify.toml`.
- Link with `components/RouteLink.jsx`. Go back with `goBack()` from `lib/history.js`, never `history.back()`.
- Import `m` from `motion/react` (`<m.div>`), never `motion` or `framer-motion`. App loads only Motion's animation features, so `layout`, `layoutId` and `drag` do nothing: the full set costs every page 15 KB. `MotionConfig reducedMotion="user"` covers reduced motion globally.
- Something that animates in after a page's first render needs its own `<AnimatePresence>`: App's `initial={false}` applies to every motion element on a direct visit.
- Heavy main-thread work waits for the entrance animation (`usePageEntered()` in `lib/pageEntered.js`). Started during it, the work swallows the animation on phones.
- Pages load with no layout shift (CLS 0, checked by the browser suite). Reserve space for anything whose size depends on late data.
- ESLint includes the React Compiler rules: calling `setState` synchronously in an effect body is an error. Derive the value, or set it in a callback.
- Keep dependencies lean: no `clsx` or `tailwind-merge`, no `node-fetch` or `dotenv` (Node has `fetch` and `--env-file`), no carousel or component-kit libraries.
- lucide-react has no brand icons; GitHub and LinkedIn are in `components/BrandIcons.jsx`.
- About's facts (`src/data/about.js`, also in the room's notebook) follow `public/Azaan_Resume.pdf`. Update both together.

## Page conventions

- Page titles use `display-heading page-title`. Keep headings in sentence case without eyebrow labels, except for the original Contact and Room designs.
- The page shell follows the header's `--page-width`. Posts use a 42rem column.

## Tests

- `tests/setup.js` skips animations, stubs `matchMedia` and `ResizeObserver`, and clears storage and the URL before each test. Stub network calls with `vi.stubGlobal('fetch', ...)`; it resets itself.
- Every browser test fails on an uncaught error, a console error or a CSP violation. WebKit runs only where the machine can launch it; CI always runs it.
- Local unit and browser runs use half the CPUs. `E2E_CPUS`, `E2E_WORKERS` and `E2E_WEBKIT=0/1` override that. `E2E_GPU=1` draws the 3D on the Windows GPU, much faster, but WSL has gone down during such runs.
- Home draws 3D, which is most of the browser suite's time. Test what every page shares (the header, the theme) on `/about`. Run a check that can't differ between browsers in one project.
- A test earns its place by failing when the site breaks. Don't assert on data, a constant or an initial state.
- Something that broke without anyone noticing gets a check in `scripts/health.js`.
- `tests/unit/agentDocs.test.js` fails when these docs name a file or npm script that no longer exists. Fix the doc in the same change.
- **Break-ui switch** (`src/dev/breakUi.js`, dev only): the pill at the top of each page swaps in fixture data and stays on for the tab. If the Room shows a book, weather or game you don't recognise, check the pill first.
