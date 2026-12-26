# idle-look-frames

Branch `10wh/idle-look-frames`, HEAD `c7c155d882c985eeb972f923b19ad36c87bdb9a9`, on main 8afe230. Pushed, no PR.

- `5a2bd06` part (b): at rest, Anime runs only its last full-screen pass (`breathe` in `src/studio/lookRenderer.js`).
- `c7c155d` (WIP) part (a): scenery stops on a machine too slow for it (`createStamina` in `src/studio/pace.js`, used by `idle()` in `camera.js`), plus tests and `.claude/rules/room.md`.

The code is complete as far as I know. WIP because it isn't fully measured or verified.

## Left to do
1. Click latency before AND after. **I did not reproduce the 776/696 ms clicks**: the queue for the shared lock was too long and I killed my runs. Those figures, and "16 ms after", are the hunter's prototype, which backed off instead of stopping.
   `measure.sh env PORT=<port> node inp.mjs soft 1 15 anime:` (also `pixel:`, `clay:`), against a build of main and one of this branch.
2. The same at CPU throttle 4 and 6 (`inp.mjs soft 4 7 anime:`). It waits 10 s before clicking, which may be too short for a throttled page to load, play the peek and stop.
3. CPU at rest on Metal: `idle.mjs metal 1 5 anime,pixel`, both builds. Only frame rates were compared so far.
4. Cost of `breathe` alone on SwiftShader (hunter: 111 ms). SLOW is 100 ms to the second rAF, so a somewhat faster machine could sit just under it: scenery on, main thread mostly busy, clicks around 100 ms. Decide whether SLOW is right from real numbers.
5. `npm run check`, then `npm run verify`. Drop "WIP:" and the "Still to do" lines from the last commit.
6. iOS Simulator or a phone: Anime and Pixel at rest, also in Low Power Mode. `npm run looks` was not run.

## Numbers so far
| What | Conditions | N | main | branch |
|---|---|---|---|---|
| Idle draw to 2nd rAF, Anime | SwiftShader | 8 | ~840 ms (750-1767) | not measured |
| Idle draw to 2nd rAF, Pixel | SwiftShader | 8 | 700 ms (667-717) | not measured |
| Same, Anime | SwiftShader, CPU 4x | 8 | ~3.8 s (1.3-11.4) | not measured |
| Same, Pixel | SwiftShader, CPU 4x | 8 | ~3 s (2.3-4.6) | not measured |
| Draw calls per idle frame, Anime | any | - | 208 | 1 |
| Idle rate, Anime / Pixel | Metal | 1 each | 12 (phone page) / not counted | 12 / 4 fps |

The four timings held the lock, but my own unlocked browser jobs overlapped some of them, so treat them as rough. Counts are exact.

## Checked on Metal (counts and pixels, not timings)
- (b) against a full draw: 0 bytes differ in all 20 of 5 skies x day/night x desktop DPR 2 / phone, and the picture does change later in each.
- 0 bytes differ at rest after: theme switches, resize, DPR change, close-up and back, object card, football, a project opened and left, look switches (Anime to Pixel, Clay and back), Moving scenery off/on, Home to Room and back, a label hovered, a drag, phone rotation, late snow with models delayed 6.5 s.
- Rate back at once after an 800 ms stall, and after 6 s without frames. That was rAF held in the page, NOT a really hidden tab.
- 30 Hz rAF: Anime 10 fps (the old interval check gives the same by arithmetic), Pixel 3.8.
- Off screen 0 frames, back on screen resumes. Reduced motion 0. Switch off 0.
- Home's scenery stops about 5 s after its first drawn frame, as on main. Single later draws (up to ~8.4 s) happen on main too: something else drawing.
- Not checked: a season change (it builds a new room), context loss on the visible page beyond the next section.

## Tests
- `tests/unit/pace.test.js`: three `createStamina` tests (30 fps phone, one stall, slow machine). New function, so nothing to fail on old code.
- `tests/e2e/room.spec.js`: "at rest the anime room redraws only its backdrop, and nothing where that is slow" (phone-chromium only, 28 s).
  Seen failing on 8afe230 (208 draw calls, expected 1) and on part (b) alone (7 frames in 1.5 s, expected 0). Passes on the branch.
- Ran: eslint on the whole repo, those tests and `agentDocs.test.js`. NOT run: the full unit suite, `npm run check`, `npm run verify`.

## Decisions
- **Stop instead of backing off.** Waiting 8x the cost gives about 1 fps (Anime) and 0.3-0.4 fps (Pixel) by arithmetic from the hunter's costs. Three Anime frames stepped that way showed the snow hopping. It also leaves about 1 click in 9 landing on a drawing. A still frame is a finished picture.
- Three slow frames in a row, so a GC pause or a tab coming back changes nothing. After stopping, whatever next draws the room earns one more frame; if that is slow too it stops again.
- 100 ms, not the prototype's 60: iOS Low Power Mode draws 30 a second, so two frames are 67 ms on a healthy phone.
- Frames while a look arrives aren't timed (shader compile, full draws).
- (b) is safe because Clay has no idle loop, so a change that forgets to call `draw()` already shows as a bug there.

## Known problems, and what to doubt
- On a stopped machine the Moving scenery switch still says on. Turning it off and on tries one frame.
- Three slow frames from a passing load also stop the scenery until something draws the room.
- After WebGL context loss and restore, `breathe` differs from a full draw (its targets are empty). Not visible: the page shows the still picture (canvas opacity 0) and that engine isn't kept.

## Scripts (`idle-look-frames/`)
Need `node_modules` beside them (symlink the repo's) and PORT; CHROME overrides the browser.
`inp.mjs` clicks, `idle.mjs` CPU at rest, `gaps.mjs` draw to 2nd rAF: use the lock. `px.mjs` pixels by sky, `stale.mjs [names]` pixels after each change: need a `mkprobe.sh` build. `behave.mjs`, `off2.mjs` frame counts.
Any build can be served with its own `node scripts/serve-dist.js --port <port>`.
