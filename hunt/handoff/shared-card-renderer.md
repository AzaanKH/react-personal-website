# One shared WebGL context for the Room's 3D cards

Branch `10wh/shared-card-renderer`, SHA `e6f5ce3747db59a725e52c7d172e7abe132edc42` (WIP, pushed, no PR). Based on main at 8afe230.

**Read first: the loss barely reproduced here, and there are NO "after" numbers.** BUILD.md step 2 says to stop if the "before" doesn't reproduce. Settle that before finishing.

## Before (unmodified main; Playwright WebKit, iPhone 15 profile)

| Script | WebKit build | Cards | Conditions | Room lost |
|---|---|---|---|---|
| `h_wk.mjs`, my copy of main | 2388 | 32 | under measure.sh | 0 of 2 |
| `h_wk.mjs`, my copy of main | 2388 | 40 | two browsers at once, no lock, machine overloaded | 1 of 3, at card 16 |
| `h_wk.mjs`, hunters' copy | 2388 | 40 | same | 0 of 3 |
| `wk.mjs` | 2405 (Playwright 1.66's default) | 32 | two at once, no lock | 0 of 6 |

- So 1 of 14 in total, against 8 of 9 in the brief. The last three rows overlapped an iOS Simulator boot (load average reached 270), which may have changed when garbage collection ran.
- `wk.mjs` also counts contexts, all 6 runs: 33 made, peak 14 live, 2 to 10 live at the end. That's close to the limit of 16, so the mechanism is real, but the loss is a race with garbage collection.
- The brief's 0 of 10 lost and 447 -> 380 ms / 395 -> 346 ms came from the hunters' prototype, not this code. I took no timings.

## Done

- `stages/viewer.js`: `takeStage` / `returnStage` keep one canvas, renderer and environment map between cards.
- `stages/ModelStage.jsx`: the canvas became an empty host div, which has the role, label, class and `data-status`. `room.css` sizes the canvas inside it.
- `tests/e2e/room.spec.js`: new test "3D cards share one WebGL context, and a lost one is replaced for the next card"; two selectors moved from the canvas to the host.
- `.claude/rules/room.md` and `CHANGELOG.md`.

## Design decisions

- **Ownership is handed over**, as in `studio/keptRoom.js`: taking the stage empties the slot. Two cards mounted at once get a renderer each, and the extra one is disposed.
- **Parking calls `setSize(1, 1)`**: meant to free the full-size buffers and wipe the last frame, so nothing stale flashes. Not yet checked.
- **A lost context is remembered** with a flag. three.js lets the browser restore it, after which `isContextLost()` is false but the environment map is gone.
- `webglcontextlost` doesn't bubble, so ModelStage listens on the host in the capture phase.
- `forceContextLoss()` isn't used: the hunters found it didn't help.

## Ran

- `npm run verify -- --quick` on the committed code: lint passes, 432 unit tests pass. `npm run build` passed on the same source.
- **Not run:** the browser suite, the new browser test (never run on the old or the new code), screenshots, any phone check.

## Left

1. Get a "before" that reproduces: a quiet machine, one browser at a time, WebKit 2388 and 2405. Then the same "after".
2. Run the new test on both old and new code. On the old code its `.room-stage-canvas canvas` selector fails first, whatever the context count, so prove the count separately.
3. Run the bad-condition scripts below, before and after. Also open: two stages at once and StrictMode (use the Vite dev server), 6x CPU throttle, drag, buttons, keyboard, reduced motion.
4. Memory held with no card open. Estimate only: about 6 MB for the environment map.
5. The breakpoint crossing (report only).
6. iOS Simulator: an iPhone 17 on iOS 27.2 booted, but the site was never opened on it.
7. The full `npm run verify`, then drop "WIP:".

## Doubts

- Cards without `onUnavailable` (consoles, PC, headset, keyboard, controller) have no context-loss listener, on main too: a loss leaves a blank stage with its buttons. The next card should recover. Decide whether they should show the error note.
- Anything `dispose` misses on the GPU used to go with its context and would now add up. `leak.js` is for this.
- `room.md`, `CHANGELOG.md` and the comment in `viewer.js` state the loss at the 16th card on iOS Safari as fact. It has only been seen in Playwright WebKit: soften them if it isn't confirmed.

## Scripts, in `shared-card-renderer/`

Set `SITE` to a built checkout, relative to the script. They need `node_modules` beside them (a symlink works).

- Used: `wk.mjs` (loss and live contexts), `h_wk.mjs` (the hunters'; WebKit 2388 path hard-coded).
- **Written but never run, so expect bugs:** `leak.js` (needs `IDS`; GPU objects and stale pixels), `bad.js` (needs `TAG`; reopening, closing mid-load, failed and cut models, lost contexts), `limit.js` (Chromium held to 8), `cross.mjs` (breakpoint).
- The hunters', not run by me: `i_card.js` (time to ready), `c_ctx.js`. `lib.js` is shared; I changed it to launch Playwright's own Chromium, also untested. Its `cover` image is read from `../before/public`.
