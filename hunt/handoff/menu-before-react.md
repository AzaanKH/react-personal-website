# menu-before-react

Branch `10wh/menu-before-react`, SHA 7e895426c628e4a546dd5d5d5900cdf7662814b7 (on main 8afe230). WIP, pushed, no PR.

## Done
- index.html: second function in the existing inline script. Runs toggle, Escape, outside press and Tab-out on the prerendered header; focuses the first link on opening.
- Navigation.jsx: prerendered header is marked `data-prerendered`. `readPrerendered()` (a useState initialiser) reads open state and focused control. Layout effect finishes the entrance transition; passive effect restores focus.
- vite/criticalCss.js: `LATER_ON_HTML` renamed `ADDED_LATER`, plus `menu-open`. CSP hash in netlify.toml matches the current index.html.
- routing.md, CHANGELOG.md updated. Browser test in tests/e2e/mobile.spec.js.

## Left, in order
1. **The last edit is only linted, never built or run**: focus restore moved from the layout effect to a passive effect. Reason: on /room, MobileRoom.jsx (its useLayoutEffect on [view]) focuses its h1 on mount. With the restore in a layout effect, the header saw focus leave (onBlur) and closed the menu at takeover. Seen on /room in Chromium. Every result below predates this edit.
2. Add a unit test for that in tests/unit/navigation.test.jsx: put a prerendered open header with a focused link in the document, set matchMedia to match `max-width: 760px`, URL /room, render App; expect Menu expanded and the link focused. Prove it fails with the restore in the layout effect.
3. Rebuild, rerun mobile.spec.js and checks.mjs. Especially: /room in both engines, focus after takeover, no replayed entrance.
4. Not yet covered: /room and /contact in WebKit, /contact in Chromium; SPA-rewrite URLs (/projects/nope, /blog/nope) in both engines. The hunter's server has no rewrites, so use scripts/serve-dist.js for those (checks.mjs stops at them: drop them with P=...).
5. "After" on 3G + 6x CPU: never measured with this code.
6. npm run check, npm run verify, screenshots.
7. iOS Simulator: not checked. iPhone 17 (iOS 27.2) was available but another thread was driving it; opened and closed again without use.

## Numbers (/about, Chromium, tap until the menu opens, median [range])
| Condition | Before | After |
|---|---|---|
| 4G + 4x CPU | 2249 ms [2243-2263], N=7 | 613 ms [593-780], N=7 |
| 3G + 6x CPU | 7816 ms [7807-7827], N=5 | not measured (hunter's PROTOTYPE: 1392 ms) |
After was measured before the last edit, on a busier machine (React itself was 2329 vs 2230 ms). That is 3.7x on 4G, not 10x. CLS 0 both; JS and total KB unchanged at the displayed precision. Command: `measure.sh node run.mjs n=7 tap=1 pages=/about nets=4g dist=<dist>`; netlify.toml must sit beside dist.

## Tests
"the menu works before the app starts, and the app takes over an open one": passed on phone-chromium and iphone-webkit. Seen FAILING in both on the old build (aria-expanded stays false), and in both with the `animation.finish()` line removed (opacity replays from 0). All before the last edit.
Ran: eslint. Did not run: unit tests, npm run check, npm run verify (the checkpoint said not to).

## Behaviour checks (before the last edit)
- Vendor JS stalled / failing, both engines: before, never opens; after, opens and stays usable.
- Stylesheet stalled: after opens styled from the inline CSS. WebKit took over cleanly at main.jsx's 10 s limit; Chromium hadn't started React within the ~12 s watched, before or after.
- JS disabled: same before and after. Button shows and does nothing; Contact works. Not fixed.
- Reduced motion: opens. Takeover seen in WebKit; the Chromium run ended before React started.
- Taps through takeover: 12 runs per engine, no wrong final state, no missed tap. A finger held across it in Chromium still opened the menu. A mouse button held across it loses that click. Holding across it on real iOS is untested.
- Enter, Space, Tab-out, Escape, plain link navigation, "Back to room" after reload: fine. No focus ring after a tap, same as before.
- Takeover kept the menu open on / (Chromium), /about (WebKit), and /projects, /projects/paxos, /blog and a post (both). WebKit's / run had React before the tap, so it proves nothing.
- Desktop 1280px header boxes and colours identical before/after, both engines. The 404 page has no menu.

## Decisions
- Mark the header, not a global "app started" flag: the marker goes away with the element, so there is no double toggle and no gap where taps are lost. React's first render isn't time-sliced, so state read in render can't go stale before commit.
- `toggled` ref: only a menu opened by React moves focus to the first link; one taken over keeps its focus.
- A link tapped before React doesn't close the menu (the page is leaving). Coming Back through bfcache could show it still open; untested.
- Theme toggle, left alone: harder than the menu. It is prerendered disabled with three icons, and needs the next-theme logic, storage, theme-color metas and label duplicated inline.

## Scripts
`menu-before-react/checks.mjs <chromium|webkit> [check,check]` (P=/a,/b picks pages). It imports `../startup/server.mjs` and `../startup/repo`, and expects `before/` and `after/` folders beside it, each with dist/ and netlify.toml. server.mjs needs key.pem and cert.pem (make new self-signed ones); run.mjs has browser paths to change. Both are the hunter's. Run few at once: load passed 90 and caused timeouts.
