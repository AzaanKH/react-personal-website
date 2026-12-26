# 10wh/football-recovers (and 10wh/football-prefetch)

- **10wh/football-recovers**: pushed at 8afe2303ac71055f6ed8b0f1355e952d9291683a, which is main. No commits of its own.
- **10wh/football-prefetch**: NOT started; the branch doesn't exist. Stack it on the first.

## State

Read the code, chose a design. **No code, no tests, no measurements, no check or verify run.** npm ci was done in the old worktree only.
Nothing below marked "design" has been built or tried.

## Numbers so far: all from the hunter's PROTOTYPE (patch.py), none reproduced by the builder

BUILD.md step 2 (reproduce "before", N>=5) is still to do. Local HTTP/2 server with a delay proxy, headless Chromium, 3D off.

| Case | Before | Prototype | N |
|---|---|---|---|
| One stalled core request, 50 ms RTT, time to score | 180.2 s | 13.2 s (13.1 for rosters) | 1 each |
| Offline then online, tab visible | 180.8 s | 0.3 s | not recorded in the files I read |
| Deep link with a hung schedule | 4601 ms (684 when healthy) | 706 ms | 5 in the script |
| Age of a new score at a poll / at worst (Chromium) | 180 s / 360 s | 0 s / about 180 s | one run, 3-4 polls |
| First open from the TV, 300 ms RTT, score / weeks | 723 / 1075 ms | 6-8 ms | 5 by script default |
| Same, 1000 ms RTT | 2126 / 3176 ms | 6 / 6 ms | 5 |

## Facts found (checked 2026-12-26)

- Sleeper sends `access-control-expose-headers: etag,date`, so a browser **cannot read Retry-After** today. A 429 needs its own default wait; still parse the header in case that changes.
- It sends ETags, so `no-cache` can be answered 304. Live headers: state `s-maxage=60, stale-while-revalidate=180`; schedule `s-maxage=600, stale-while-revalidate=600`. The hunter's server uses 60/300 for everything. I didn't check matchups or rosters.
- `netlify/lib/nflPlayers.js` gives its upstream 20 s. A 10 s client timeout would give up on a cold cache miss that would have worked. Compare with the function's own time limit before choosing.

## Problems in the prototype (from reading it; not seen in a browser)

1. It passes `schedule: null` to onScore, so on every poll gameStatus goes null and back: the Final badge would leave and return, and open lineups would show 0.00 for "Yet to play".
2. Promise.all rejects while its siblings run for up to 8 s more, so a retry at 5 s overlaps them. Abort the attempt's controller when it fails.
3. If matchups or users fail, each retry also repeats up to 17 weeks and the bracket, about 24 requests, because the weeks are saved only with the whole.
4. A fixed 8 s timeout could make a very slow connection that succeeds today fail for ever. Test 2000 ms RTT too.
5. warmSleeper writes to localStorage and the hook doesn't share its promise, so a quick click fetches twice, and nothing is shared when storage is full.

## Design, branch 1

- sleeper.js: per-request timeout as an option, 8 s, doubling with each failure to about 30 s. `cache: 'no-cache'` only on rosters, the current week's matchups and the schedule. Errors carry a wait: Retry-After if readable, else 60 s for a 429.
- Start fetchSeason only after rosters, users and matchups are in. A failed attempt then costs at most 6 requests and the `history` promise goes away. Check that the weeks don't get slower.
- Schedule outside the Promise.all. onScore uses it if it has arrived; if still pending, carry over the saved gameStatus for the same season and week; call onScore again if it arrives before the weeks. If it fails, null, as today.
- useSleeper.js: one setTimeout to a `due` time instead of the interval. After success, fetchedAt + 3 min. After failure, 5 s doubling to 3 min. Never while a fetch runs or the tab is hidden (but still load at once on mount). `online` resets the backoff and retries, except during a 429 wait. Clamp the delay so a changed clock can't stop polling.
- Keep the 429 wait at module level, or leaving and reopening football bypasses it; a remount during it should show the error, not a skeleton.
- Clear `error` in onScore, not only when the weeks finish.
- Storage full: setItem can fail and leave an OLD summary in place. Keep the new one in memory when a write fails and read that first; otherwise every poll asks for all the weeks again.
- nflPlayers.js: a timeout; the existing finally() then clears the stuck promise.
- Tests: AbortSignal.timeout is probably not faked by vi.useFakeTimers; stub it with a setTimeout-based one. Update interests.md, and say in the commit that no-cache is a correctness fix and what it costs (count network requests: SWR already revalidates in the background, so it may be the same number, only blocking).

## Design, branch 2

- Split fetchSleeperSummary into the score and a way to finish the weeks. Keep the score fetched ahead, in flight or done, in one module-level slot that useSleeper takes if under 3 minutes old. Sharing then works on a quick click and with full storage.
- Leaning towards the score only when the TV area opens (up to 6 requests, not about 20) and the weeks on click. Measure against: everything; only pointer/focus intent on the row; state and leagues only.
- Not cancelled when the area is left: timeouts bound it and coming back reuses it. A 429 there sets the shared wait.
- Trigger: `Collection` in src/studio/ClayCollection.jsx serves both layouts (wall 'screen', group not 'football'). Wait for the room to be 'ready' or 'static' (useStudioRoom.js) and the camera to land; I hadn't found the landing signal yet (look at `demo` in studio/camera.js). Skip if navigator.connection?.saveData. useGameDay already asks for state and schedule, so the connection may be warm.

## Still to do for both

Everything in BUILD.md steps 2-7, plus the bad conditions: 50/300/1000 ms RTT, hang, 500, 429, mid-way drop, offline and back, 32 teams with 17 weeks at 6x CPU, storage full, quick click during the prefetch, leaving mid-fetch. Count requests over a long outage and on 429. Check confetti-once, privacy, and "never turn an absent score into 0".

## Scripts (football-recovers/)

The hunter's, not mine: only the paths were changed, and they pass `node --check` but were not rerun. Set REPO to a checkout with node_modules, and DIST to a build (default REPO/dist).
- lib.mjs (server, delay proxy, faults), timing.mjs (opens), hang.mjs, deephang.mjs, faults.mjs, extra.mjs (names, offline), stale.mjs and swr.mjs (score age), huge.mjs (32 teams, storage full, 429), patch.py (the prototype; it also edits useSteamData.js, which isn't ours).
- Deliberately NOT copied: `rec/` (real league data), key.pem, cert.pem, spki.txt. lib.mjs needs all of them beside it: make a new self-signed pair with its SPKI hash, and synthetic rec/*.json (tests/e2e/football.spec.js has a made-up league to start from).
- lib.mjs, swr.mjs hard-code macOS paths to Playwright's browsers; change executablePath elsewhere.
