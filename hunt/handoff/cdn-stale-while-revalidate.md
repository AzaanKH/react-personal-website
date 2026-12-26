# cdn-stale-while-revalidate

Branch `10wh/cdn-stale-while-revalidate`, SHA `c77df3942b7c62253c07360d8ce39db715827155` (one WIP commit on main 8afe230). Pushed, no PR.

## Done
- `netlify/lib/steam.js`, `nflPlayers.js`, `reading.js`, `netlify/functions/weather.js`: good answers send `Netlify-CDN-Cache-Control: public, durable, max-age, stale-while-revalidate`.
- Weather: 5 s upstream timeout (the browser gives up at 10 s) and `Netlify-Vary: query=none`.
- Reading errors: were `durable` with a 24 h stale window; now 5 min only, no `durable`, no stale window.
- `src/lib/nflPlayers.js`, `src/lib/currentRead.js`: localStorage age counts from the answer's `timestamp`, not arrival.
- `.claude/rules/functions.md`, `CHANGELOG.md` updated. `src/hooks/useSteamData.js` not touched.

## Left
1. Prove the new tests fail on old code: put main's versions of the six source files in place, run `tests/unit/apiCaching.test.jsx`, then restore. NOT DONE.
2. `npm run check`, then `npm run verify`. NEITHER RAN. Lint has not run either.
3. The read-only script for the coordinator (TTFB, Cache-Status and Age for each GET endpoint against a base URL, serial, at most 30 requests). NOT WRITTEN. 8 URLs (4 steam, nfl-players, reading, weather, finishers) x 3 = 24. To see SWR, ask for steam profile again 65-115 s after its first answer.
4. Slow (not hanging) upstream simulation. Not done.
5. Reword the commit without "WIP:".

## Before (live site, unmodified code)
Forced misses through measure.sh, one Mac, TTFB including TLS setup (~85 ms). `count=11..15` is in the cache key; every one showed `Netlify Edge; fwd=miss`. The machine was under heavy load.

| Endpoint | N | Median | Range |
|---|---|---|---|
| steam profile | 5 | 427 ms | 338-791 |
| steam recent | 5 | 394 ms | 345-567 |
| steam games | 5 | 399 ms | 370-604 |

- So misses reproduce, but recent and games are faster than the task's 552 and 721 ms (N=1 each).
- Earlier, outside measure.sh: steam misses 387-1536 ms (N=7); one level edge hit 125 ms; weather 860 and 320 ms, both waiting on upstream.
- nfl-players 1.87 s and reading 1.16 s did NOT get reproduced: both were in the durable cache (261-539 ms, N=2 each). Those remain the task's N=1 figures.

After: nothing measured. Predicted: expired answers served in about the time of a hit, 40-300 ms, depending on edge or durable.

## Seen live
- Netlify sends `Age` counted from the original answer (12870 s on nfl-players, browser max-age 3600), so by HTTP rules a browser treats an old copy as expired. That is why `Cache-Control` was left alone.
- Repeat requests hit different edge nodes and missed again seconds apart, so `durable` matters as well as SWR.
- reading was served `Netlify Durable; hit; ttl=-9274`: durable plus SWR works.

## Windows and why
| Endpoint | Fresh | Stale | Why |
|---|---|---|---|
| profile | 1 min | 1 min | "Now playing": 2 min at most |
| recent | 10 min | 1 day | Room says "in the last two weeks" with no date beside it. After a longer quiet spell the visitor still waits |
| games, level | 1 h, 1 day | 7 days | Totals barely move; the gaming section shows "Updated" from the oldest timestamp |
| nfl-players | 1 day | 7 days | Names and teams; a newly signed player can be missing for one visit |
| reading | 1 h | 7 days | The alternative on screen is status.json, edited by hand |
| weather | 15 min | 45 min | Shown as now. useWeather keeps it an hour from arrival, so up to 2 h old in total |

- Refetch loop: none. useSteamData fetches once per mount; an old body is stored with its old timestamp, so the next mount asks again. Tested.

## Tests
`tests/unit/apiCaching.test.jsx` (new): headers for 7 endpoints; 429, 500, bad JSON and a hang for each; refresh stays no-store; old answers in the player, reading and Steam clients. It and 7 related test files passed together (123 tests). Not yet seen failing on old code. The Steam no-loop test should pass on old code too: it is a guard.

## Doubts
- Netlify's docs, blogs and knowledge base (read Dec 2026) say nothing on what a failed background refresh does to the old copy, on `query=none`, or on whether a deploy clears the durable cache specifically (they say deploys invalidate the context's cache). functions.md says "A deploy clears the cache"; the preview can confirm it.
- A reading or weather error is cacheable for 5 min, so it may replace a good old copy for that long. Kept because no rate limit is left to protect Hardcover. Steam and nfl-players errors are no-store.
- Netlify says a URL should always return the same `Netlify-Vary`; steam and nfl-players errors omit it, as before.

## Script
`cdn-stale-while-revalidate/before-steam-miss.sh`: the 15 forced misses. Sends 15 live requests to Steam's quota.
