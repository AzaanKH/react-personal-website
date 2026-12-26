# 10x Win Hunt: findings (8afe230, measured 2026-12-25/26 on an M1 Pro)

Working notes on `t3/10x-win-hunt`. Not for merging and never part of a fix PR. All numbers are from the Mac: on another machine re-measure before AND after, and never compare across machines. Scripts are in `hunt/scripts/`, builder notes in `hunt/handoff/`. Private league values were redacted from scripts; recorded API responses (`rec/`) were left out because this repo is public, so record them again locally and never commit them.

Conditions, unless noted: headless Chromium, local HTTP/2 + brotli server with a modelled link. 4G = 1.6 Mbps/150 ms + 4x CPU, 3G = 400 kbps/400 ms + 6x CPU. N=5, median.

## Findings that became branches

| Finding | Today | Prototype | Cause |
|---|---|---|---|
| Drop while loading: cut 6 s, six cut points 0.7-3.0 s, one run each in Chromium and WebKit phones | 0 of 12 recover in 20 s | 12 of 12, 3.0-4.1 s after the link returns | Nothing retries: entry script in index.html; useStudioRoom.js:73-85 (offline() is final); shelfArt.js load(), gaps preserved by keptRoom. Prototype had no reload cap |
| Steam shelves, returning visitor, expired cache (GamingSection alone, N=9) | 743 ms | 14 ms | useSteamData.js deletes expired entries, 60 s profile TTL sets loading for all, allSettled waits for the slowest |
| Same, library call hangs 8 s (N=5) | 8353 ms | 14 ms | |
| Steam shelves, first visit / with the hang | 744 / 8351 ms | 571 / 569 ms | |
| Football first open from TV area, score at 50/300/1000 ms RTT | 226 / 723 / 2126 ms | 6-8 ms | Nothing fetched until the click, then a waterfall in sleeper.js. Weeks: 326 / 1075 / 3176 ms. Needs dwell time; ~20 extra Sleeper requests per stale TV visit; deep links don't gain |
| One stalled Sleeper core request (N=1) | 180.2 s | 13.2 s | No timeout, only the 3-minute poll retries (useSleeper.js) |
| Offline, then online, tab visible (N=1) | 180.8 s | 0.3 s | No online listener |
| Hung schedule, deep link, 50 ms RTT | 4601 ms (healthy 684) | 706 ms | Schedule is in the Promise.all before onScore |
| Lineup names after a hang (N=1) | none until reload | 104 ms on reopening | nflPlayers.js shares a stuck promise, no timeout |
| Live score age in Chromium | 180-360 s old, labelled now | 0 s, 180 at worst | Sleeper sends SWR=300 without max-age; needs cache: 'no-cache'. WebKit 27.2 not affected |
| Click on Style, Anime, SwiftShader (N=15) | 776 ms | 16 ms (16-120, N=13) | idle() in camera.js asks 12/4 fps whatever a frame costs (394/335 ms) |
| Click on Style, Pixel, SwiftShader (N=8) | 696 ms | 16 ms | Same. Reach: no working GPU AND look chosen. Weak real GPUs unmeasured; Metal never triggers it |
| Anime idle frame, Metal / SwiftShader | 8.8 / 416 ms, 208 draw calls | 2.4 / 111 ms, 1 call, byte-identical | Only the backdrop's time uniform changes |
| Phone Menu usable, /about, 4G / 3G | 2255 / 7840 ms | 531 / 1392 ms (4.2x / 5.6x) | toggleMenu is React-only. Visible from 1536 ms on 3G. Vendor JS stalled (N=2): never vs 539 ms |
| /api/steam CDN miss: profile / recent / games (live, N=1 each) | 327 / 552 / 721 ms | ~43 ms predicted | cacheHeaders sets only max-age. Edge hits 37-71 ms (N=4 each); a durable hit at a new edge ~150 ms |
| /api/nfl-players, /api/reading past the 24 h window (live, N=1) | 1.87 / 1.16 s | 0.23-0.26 s | SWR window too short for the traffic |
| 16th 3D card kills the Room's 3D, Playwright WebKit | 8 of 9 runs | 0 of 10 with one shared renderer | viewer.js:72 makes a context per card, dispose() (:326) frees it only at GC. forceContextLoss() does NOT help (10 of 10 lost). Cards ready 447 -> 380 ms phone 4x, 395 -> 346 desktop (incl. 320 ms entrance) |
| IGDB covers in console cards, 528 px for 188 px | 638 KB / 8 | 214 KB (3.0x) | igdbCover in posters.js |
| Hashed Steam capsules, 600 px for 288 | 912 KB / 4 | 282 KB at 1x (3.2x) | artFromAssets in steam.js |
| /projects phone thumbnails | 144 KB | 35 KB (4.1x) | assistant.webp is 1920x1200, 113 KB, 9.2 MB decoded |

Correct the claims when building: football and Steam numbers are the data path alone, with 3D off or in a harness, not a full /room visit.

## Seen, not being built
- Stalled stylesheet at the end of body blocks React in Chromium (not started at 30 s, N=2). media="print" swap starts React at 12.1 s, but later UI may be unstyled and no-JS never gets the sheet. Rare; medium risk.
- Home downloads full shelf art (615 of 1,230 KB) for tiny shelves; after the room appears, so data not time. Three local posters 133 -> 14 KB at 128 px; the rest unmeasured.
- Blog scroll re-renders ~300 components a frame (2.9 ms at 4x CPU, p95 gap 17 ms): imperceptible.
- Finishers: simultaneous finishes get 503 after four write attempts (16% at 5, 44% at 10): unlikely here.
- Drawing at 1x on software WebGL: under 2x and softer.
- Weather in the browser waits an hour to retry after a failure (read from code).
- Anime's multisampled buffers ~229 MB on a 2x desktop (estimate).

## Ruled out, with numbers
- FCP 168-176 ms fast, 660-720 on 4G, 1536-1608 on 3G. React mounts in 242-285 ms on a fast link. JS 177 KB brotli off the 3D pages; splitting might save ~60 KB (estimate).
- Late LCP: a web-font reporting artefact. CLS 0-0.016.
- Second visit on 3G: 0.46 s vs 1.58. Compression, immutable assets, 304s, lazy loading and the triple carousel are fine.
- Leaks in Chromium: none over 26-65 cycles of navigation, cards, looks, breakpoint, areas, projects.
- INP on a phone at 4x: menu 32, theme 32-40, project 56/64, book card 48, typing 16 ms. Navigation 465-529 ms, nearly all the intended fade.
- Idle: Clay, Storybook, Blueprint and Home draw 0 frames at rest. Drag: 101 calls in Clay, ~206-228 in others, 1-2.5 ms of JS. No layout thrash.
- Server: 14.7 MB player file parses in 59 ms, trims in 7.6. 10,000 Steam games 252 ms vs 169 for 67.
- Client: 32-team league 295 vs 290 ms; 5,000 Steam games 580 vs 405 ms at 6x CPU; no refetch storms.

## Not measured
Real phones and iOS Safari, weak real GPUs, hidden tab, season drive, look-switch latency, CDN stampedes, deploys clearing durable cache, how often visitors drop out mid-load.

## Room build hunter
See `hunt/handoff/room-build.md`: compiling shaders without blocking cut the longest task after the room appears 594 -> 56 ms on a throttled phone, first visit. No branch yet.

## What the builders corrected
- shared-card-renderer: the loss reproduced in only 1 of 14 runs on main (hunter: 8 of 9). It depends on when garbage collection runs. Get a clean "before" first; if it doesn't reproduce, stop.
- recover-dropped-connection: retrying import() alone does NOT recover in WebKit when a dependency was lost; load every file with fresh modulepreload links first. Contact fields typed before React starts would be lost by a reload.
- menu-before-react: 3.7x on 4G in the real fix (2249 -> 613 ms, N=7), before its last edit.
- steam-shelves-cached: 743 ms reproduced on the real /room. "After" is the same frame as the section. Two visible design changes need the owner's approval.
- cdn-stale-while-revalidate: live Steam misses N=5: profile 427, recent 394, games 399 ms. The 1.87/1.16 s figures were not reproduced.
- idle-look-frames: 776/696 ms clicks not reproduced yet. Slow machines now stop the scenery instead of backing off.
- right-sized-images: about 3x, file sizes only so far.
- football: the hunter's patch has bugs (flickering Final badge, overlapping retries, double fetch); don't apply it as is.

## Planned ranking (provisional until re-measured)

| # | Fix | Win | Risk | State |
|---|---|---|---|---|
| 1 | recover-dropped-connection | High | Medium (reload loop) | designed, no code |
| 2 | football-recovers | High | Low | designed, no code |
| 3 | steam-shelves-cached | High | Low to medium (visible changes) | WIP code |
| 4 | room-build (shader compile) | High on first visits | Medium | prototype, no branch |
| 5 | football-prefetch | High on first open | Medium (extra Sleeper requests) | not started, stack on football-recovers |
| 6 | menu-before-react | Medium (about 4x) | Medium (takeover, iOS untested) | WIP code |
| 7 | cdn-stale-while-revalidate | Medium, unproven until the deploy preview | Medium (staleness) | WIP code |
| 8 | idle-look-frames | Medium (big ratio, few visitors) | Low to medium | WIP code |
| 9 | right-sized-images | Low to medium (3x bytes) | Low | WIP code |
| 10 | shared-card-renderer | Unclear until reproduced | Medium | WIP code |
