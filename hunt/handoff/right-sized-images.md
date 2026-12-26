# right-sized-images: WIP, implemented but not measured or tested

- Branch `10wh/right-sized-images`, SHA `ae01a48f8e86803e54a2494df30021319c00f3b6`, one WIP commit on main 8afe230. Pushed, no PR.

## Done (code)
- **Console-card covers**: `small` (IGDB `t_cover_big`, 264px) goes on the stage from `gameObject` in `src/data/room.js`. `Cover` (`LiveBits.jsx`) uses it through `smallerSource` (`src/lib/posters.js`), which builds srcset/sizes.
- **Hashed Steam capsules**: `netlify/lib/steam.js` adds `art.capsuleSmall` (the 1x, 300px). `art.capsule` is still the 600px one, so old clients and old cached payloads keep working. `PosterCard` tiles use the small one.
- **Opened card** (`PosterStage`): starts with the small picture only if a tile on the page already loaded it, then swaps to the large one. A 1x screen keeps the small one. The small one is declared with `sizes` = the large width, so its layout size should be the same.
- **/projects**: new `assistant-640.webp` (24,938 B, was 112,672) and `start-sit-compare-640.webp` (15,498 B, was 31,302), used by the row stills, hover card and its preload. `hasPicture` (`studio/pictures.js`) keeps the full file if the room's monitor has loaded it (Home -> /projects). `HoverPreview`'s `preload` is now a function returning `{ src, srcSet, sizes }`.
- **netlify.toml**: the usual one-day header for `/room/kerry-park-*`, `/room/minion-duo.webp`, `/room/minions.png`, `/projects/start-sit-compare*` (not in the brief, same gap) and `/favicon.svg`. Netlify's docs allow `*` inside a path segment for headers. `matchesPattern` in `scripts/lib/netlifyToml.js` now understands a trailing `name*`.

## Numbers so far
File sizes, live CDN, N=1 each (static files). NOT page measurements:
| Item | Before | After | Ratio |
|---|---|---|---|
| All 39 IGDB covers in interests.json | 2,979,405 B | 978,207 B | 3.05x |
| Nioh 3 hashed capsule | 224,632 B | 63,398 B | 3.5x |
| Both /projects stills | 143,974 B | 40,436 B | 3.6x |
- All 39 covers have the same shape at both sizes (checked). Steam's two sizes: not checked for shape.
- The brief's figures (638 KB vs 214 KB for 8 covers, 912 vs 282 KB for 4 capsules) are from the hunt; I have not reproduced them. This is about 3x, not 10x.
- No timings, decoded pixels or after-build page measurements exist yet.

Slots in CSS px, unmodified build, live-recorded data (slots.mjs, N=1 per width; 320 to 2560 wide):
console-card cover 88-112 (93 at 390px wide, 94 on desktop); Steam tile 85-170 (106 at 390, 144 at 1440); shelf tile 88-145; opened card 189 on phones, 234 on desktop, 269 at 768.

## Decisions, and why
- `sizes` is understated on purpose (88px covers, 100px Steam tiles), so a 3x phone picks the small file. With honest sizes Safari would take the large one and a 3x phone would save nothing. Real density at 3x: covers 264 for 279 device px at 390px wide (95%), but 264 for 321 at 430px (82%); Steam tiles 300 for 318 (94%) and 354 (85%), the same as legacy Steam games beside them, whose "600x900" file is really 300x450. LOOK at 430px @3x; if covers are soft, raise 88px above 400px-wide windows, and say it saves nothing there.
- Shelf games (Super Mario Galaxy 2, Teamfight Tactics) have no `small`: the 3D shelf already loads their large cover, so a small one would be an extra download.
- The project page's own picture stays full size: 640 is soft at 2x and 3x, and it needs a third size.
- List -> project now fetches both sizes: 24.9 KB more for that picture, still about even overall for the two pages. Opening a card adds the large file (28 KB small + 86 KB large on one sampled cover), so the saving shrinks with each card opened. Count both.

## Left
1. Unit tests: `steamProxy.test.js` "resolves hashed paths" should now fail because of `capsuleSmall`: update it. Add tests for the tile srcset, the card's swap, the fallback chain, `hasPicture`, and `matchesPattern` (`/room/kerry-park-*` matches the photos, not `/room`). Prove they fail on 8afe230.
2. Clear the one lint warning: `previewSource` exported from `ProjectVisual.jsx` (react-refresh/only-export-components); move it to a lib file.
3. Measure before/after: bytes and decoded pixels at DPR 1/2/3, phone and desktop; time to visible images on slow 4G and 3G, N>=5, through the lock; CLS; Home -> project; card open; 404s; 100+ games in one row. Compare screenshots, including a card mid-swap.
4. Check a browser really keeps the small picture on screen while the large one loads, in WebKit too. Assumed from the HTML spec, not tested.
5. Update `.claude/rules` (interests, room, home-projects, routing's caching line) and CHANGELOG.md.
6. `npm run check`, `npm run verify`, manual checks.

## What ran
ESLint: 0 errors, 1 warning (above). `npm run build`: passed. Both ran before two tiny edits (a moved comment/constant in PosterCard, `? : null` to `&&` in posters.js). Unit tests, browser suite and verify: NOT run. No tests written.

## Known gaps
- If the small file 404s but the large exists, the tile goes to the header or text tile without trying the large one.
- The API answer grows by one URL per hashed game (37 of 67 in the recorded library); size not measured.
- `capsuleSmall` reaches visitors only once /api/steam's cached answers expire.

## Scripts (`right-sized-images/`)
- `server.mjs`: the hunt's Netlify-like server plus recorded CDN images (`BREAK=<regex>` gives 404s; `API_PATCH=<module>` rewrites API answers, needed to add `capsuleSmall`; neither tried yet). Env: PORT, DIST, REPO.
- `lib.mjs`: browser launch and request log. `slots.mjs <port>`: slot sizes. `ratio.mjs <repo>`: cover shapes and bytes.
- They need, beside them: `api/`, `cert.pem`, `key.pem`, `spki.txt` and `chrome.txt` from the hunt's `network/` folder (not copied: a private key and a Mac path), an empty `cdn/`, and a `node_modules` link. Build 8afe230 for the "before" dist.
