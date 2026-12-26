# recover-dropped-connection

Branch `10wh/recover-dropped-connection`, SHA 8afe230 (main's commit). **No source changes yet**: only experiments and a design. Nothing below about the fix is implemented.

## Main finding: the sketched retry does not work in WebKit
Measured with small test modules (not the real site), Playwright Chromium 160 and WebKit 27.2, one run per case (`imports.mjs`, `imports2.mjs`):
- Chromium refetches after any failure (cut, partial body, 404), in the module or in its static imports.
- WebKit refetches only if the module *itself* failed. If the module arrived but one of its static imports didn't, it stays broken for the life of the document: later import() calls make no request. A `?query` on the parent doesn't help. Importing the lost dependency directly fixes that dependency, not the parent.
- `camera-*.js` statically imports BufferGeometryUtils (three core, 624 KB raw), minions, headset, RoundedBoxGeometry; `shelfModels-*.js` (183 bytes) imports the meshopt_decoder chunk. So hunt/network/patch's `again(() => import('./camera'))` can retry forever without a request on iPhones. The hunter's 12 of 12 doesn't show this; why it passed was not investigated (perhaps those cuts lost the entry script and reloaded).

## What works: wait for the files, then import
`gate.mjs`: add a fresh `<link rel="modulepreload" crossorigin>` per file, wait for every load event, and only then import(). On an error remove the links and retry later.
- Healthy load, both browsers: 1 request per file, whether the gate starts mid-download or after. No double download.
- Lost module, dependency, nested dependency, several, or all: every case recovered in both browsers. One WebKit case (all four files lost, gate after the preloads) needed one extra try after the server came back, so the retry loop must tolerate a quick failure.
- Still to prove on the real build.

## Design planned (untested unless stated)
Commit 1, entry script:
- Separate inline script in index.html, after the JSON-LD script (away from the theme script the menu-before-react branch edits), with its own hash in netlify.toml. `checkInlineScriptHashes` loops over all inline scripts, so by reading it already supports two. Update the CSP comment there ("the one inline script") and .claude/rules/routing.md.
- Capture-phase error listener. Act only on SCRIPT elements with /assets/ in src: React can't be running then, and lazy imports, images and modulepreload links never match.
- Probe: HEAD of the page, no-store, waits 1, 2, 4, 8, 16, 30, 30... s and on `online`, none while hidden; so at most 2 a minute in a long outage. Reload when it answers ok.
- Cap 3 reloads via a sessionStorage counter that main.jsx clears when it runs. If storage throws, reload only if the navigation type isn't already `reload` (so once).
- Deploy removed an asset: the first reload gets new HTML; if it still 404s, the cap ends it.
- Contact's prerendered fields are enabled before React starts, and text typed there isn't in the sessionStorage draft, so a reload would lose it. Needs handling (e.g. don't reload, or save the draft first). Check what a normal slow start does to such text today.
- Stylesheet only: main.jsx starts React on the link's error, or after 10 s if the error came earlier, and never refetches. Plan: the inline script marks the failed link, main.jsx fetches it again in place, keeping the 10 s limit before React starts.
- HTML cut short may lack the stylesheet link at the end of body altogether: main.jsx then starts at once with no stylesheet. Check with early cuts.
- Residual risk: the connection drops between the probe and the reload, leaving the browser's own error page.

Commit 2, in place:
- `lib/again.js`: waits 1, 2, 4, 8, 16, 30, 30 s (8 attempts in about 91 s, then give up), or `online`; none while hidden; stops when the caller has gone.
- `studio/loadCamera.js`: the gate plus import('./camera'), memoized while pending, used by main.jsx and useStudioRoom.js. Retry only the load, never a mountRoom failure (no WebGL). Skip the gate where `relList.supports('modulepreload')` is false: the link would never fire. Safari before 17 then keeps a plain retry.
- The gate needs the file list. vite.config.js already computes it for Home's and the Room's preloads; put it in a meta tag on every page so in-app navigation has it too.
- shelfModels: have components/room/stages/viewer.js import its GLTF loader from studio/shelfModels.js instead of building its own. Both then need the same modules, so the bundler should make one chunk with nothing to lose separately. Check the chunk output.
- Merging three.js into the camera chunk would also avoid the bug, but returning visitors would download three again after any Room edit. Rejected for that.
- shelfArt images and models, and studio/pictures.js (the screens), use `again`. Keep the lamp while retrying; show the still when it gives up.
- Still picture (HomeRoom.jsx, Diorama.jsx, the same line twice): hide it on error, retry, show it when it loads.
- Images never cause a reload. Images already in the Room's DOM (book covers) are not covered by this plan.

## Numbers
None of my own on the real site: the baseline matrix was still waiting for the shared lock when stopped. The hunter's 0 of 12 / 12 of 12 are not re-confirmed.

## Tests, check, verify
No tests written. `npm ci` and `npm run build` of unmodified main succeeded. Lint, unit tests, `npm run check` and `npm run verify` not run.

## Scripts (in this folder)
- `imports.mjs`, `imports2.mjs`, `gate.mjs`: run with `node`, need `node_modules` alongside. Ports 7431-7433.
- `matrix.mjs`: cut-point matrix, both browsers, a shaped proxy per lane. **Never run, so unproven.** Put it next to hunt/network's server.mjs, cut.mjs, api/, spki.txt, chrome.txt and certificate files. Env: REPO DIST TOML CUTS N ENG PATHS OUT DROPS PAR KBPS RTT WAIT BASE. chrome.txt holds this Mac's browser path, and server.mjs a default REPO path: set both on the new machine.
  Planned: CUTS=700,1200,1600,2000,2500,3000,3500,4200 N=3; then DROPS=2; then OUT=60000 WAIT=60000; slow 3G as KBPS=400 RTT=400.

## Left
Everything from the "before" run on: implement both commits, tests seen failing on old code, the matrix before and after, the must-check list, healthy-load cost, CHANGELOG, rules, check, verify.
