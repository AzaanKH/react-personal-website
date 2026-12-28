---
paths:
  - "src/components/interests/**"
  - "src/data/interests.json"
  - "src/lib/sleeper.js"
  - "src/lib/fantasySeason.js"
  - "src/lib/nflPlayers.js"
  - "src/lib/carousel.js"
  - "src/lib/posters.js"
  - "src/hooks/useSleeper.js"
  - "src/hooks/useSteamData.js"
  - "scripts/add.js"
  - "scripts/lib/catalog.js"
---

# Fantasy football, Steam and poster shelves

## Sleeper (`lib/sleeper.js`, `hooks/useSleeper.js`)

- Fetched straight from the browser. The league is found by name for `state.league_season`, because a keeper league gets a new `league_id` each season.
- **Privacy: only the owner's team is ever named.** Opponents are a score only, and the league name, ID and Sleeper link are left out of the summary, not just hidden, so the league can't be found from the page.
- The schedule and headshots come from **undocumented** Sleeper endpoints, so the page must work without them. The schedule has its own 4s timeout and never holds back a first score by more than 300ms: later than that, the score is given again with it, without waiting for the finished weeks. With this week's games already on screen, the old score stays up until it's in, or a won week's badge would blink; headshots fall back to initials.
- **Failures**: a request gets 12s (twice as long after each failure, up to a minute, so a slow link still gets there), and a failed attempt drops its other requests. `useSleeper` tries again after 2s, doubling to a minute, or at once when the connection returns; a check still without a score then gets one more second before it's started over. One check at a time, none while the tab is hidden (also the first), and a minute's wait after a 429 on any request, which reopening football doesn't skip. The finished weeks are asked for last, once nothing can fail the attempt, or every retry would repeat them.
- Rosters, this week's matchups and the schedule use `cache: 'no-cache'` (the schedule not on a first visit, which shares the request `gameDay.js` has just made). Sleeper sends `stale-while-revalidate`, so otherwise the browser shows the previous check's score as "Updated now". Sleeper's CDN can still be a few minutes behind.
- `matchupResult` returns won, lost or tied only once **every** game that week is `complete`, so a Thursday lead never counts. It covers the head-to-head only; the league also has median games, so the record has two results a week.
- **Finished weeks and the playoffs** (`fetchSeason`, `lib/fantasySeason.js`) never hold back the score either: `onScore` hands it over first, and a placeholder keeps their space. A finished week is kept in the saved summary and not asked for again, except the latest, whose stats can still be corrected. Each week fails alone and is listed in `missing`; with one missing there's no drive, as the ball would be in the wrong place. A saved week counts only for the same league and scoring (`source`, a fingerprint, never the ID).
- Never turn an absent score into 0: it made up a win. Ties are counted apart from wins. Bump `CACHE_KEY` in `useSleeper.js` when the summary's shape changes.
- In a playoff week with no game (a bye), Sleeper has no matchup, so the card says where the season stands instead (`PlayoffNote`).
- The weekly chart (`SeasonWeeks.jsx`) is one `slider`: each column is narrower than a finger, so the whole chart is the target and the arrow keys read out each week.
- The win confetti (`VictoryBurst.jsx`) plays once per week per page load, tracked outside the component so a schedule fetch that fails and recovers doesn't replay it.

## Steam (`hooks/useSteamData.js`)

- `endpoints` must be a stable reference (module constant or `useMemo`).
- `refetch()` adds a unique `refresh=<nonce>`: `cache: 'reload'` skips the browser cache but not Netlify's CDN.
- `lastUpdated` and the cache lifetimes count from the server's `_metadata.timestamp`, not when the browser got it. The lifetimes mirror the proxy's.
- **Saved games outlive their lifetime, in the PC games section only** (`showExpired`): a returning visitor sees them at once while new ones load, for up to 14 days. They come without `playtime_2weeks`, and the section leaves out "Last two weeks" while it's missing. `profile` is never shown past its 60 seconds, or it would claim "Now playing". A saved time in the future counts as expired.
- Every answer, saved or fetched, gets its claims checked in `normalizeSteamResponse`: one that isn't current loses its two-week hours or its "Now playing", and times are compared with the server's clock, not the visitor's.
- New answers apply together once all have settled. One older than the saved answer is dropped (the CDN or browser can still hold a copy from before a Refresh), going by the server's timestamps and for a day at most. Failed endpoints keep their old data and are listed in `errors`.
- The section shows saved shelves, with their date, instead of the skeleton only if both would draw a game. Otherwise it waits: a shelf that appears later pushes the rest down.
- Shelves that started from saved games keep their height for the visit (`heldCount` on `PosterShelf`): a lone game stays one, with "Show all" for the rest; a row stays a row, with room for two-line titles. If the new answer has no games, a "No games to show" tile takes the row, never older games. A shelf the visitor clicked or focused before the answer stays as it was, or its focus would be lost; Refresh lets go of it.
- **The card on top** (`SteamActivity`, `lib/steamActivity.js`) reads "Now playing" or "Last played" with its date, and never leaves, so nothing below it moves. Now playing needs a profile answer under 60 seconds old when it's shown first; it then stays until Refresh. Last played is the library's latest `rtime_last_played`, not the first recent game. The library can be an hour behind, so a game seen being played this visit counts as played then.
- The header keeps one height whatever its status says (`ReservedStatus`, and `steady` on `Section`). The date, the time and the failure notice each wrapped it at different widths, which moved the shelves.
- Newer games keep store art in hashed folders, so the fixed paths 404. `steamArt` in `lib/posters.js` uses the proxy's `art` first, then the fixed paths.
- Their capsule comes at two sizes: `art.capsule` (600px) for the card and `art.capsuleSmall` (300px) for a tile. The fixed path's `library_600x900.jpg` really holds 300x450, so it has no small one.
- A tile tries its small picture, the full one, the header, then its title (`tileSources`). Its `sizes` is deliberately under its real width, so a 3x phone takes the small file; the real width would send it the full one. Console covers (`Cover` in `LiveBits.jsx`) do the same, except from 410px wide, where the small file looked soft at 3x.

## Poster carousel (`PosterCarousel.jsx`, maths in `lib/carousel.js`)

- Rows of 7 or more posters are a native scroll container advanced by an animation frame loop. The list renders three times, and the position wraps within the middle copy.
- The outer copies scroll into view, so they must stay **clickable**: `aria-hidden` plus `tabIndex=-1`, never `inert`.
- While focus is inside the row it neither moves nor wraps. Check `viewport.contains(document.activeElement)`; focusin/focusout don't always fire.
- Mouse drag captures the pointer only after 5px, so clicks still reach links.
- "Show all" swaps to a grid (WCAG 2.2.2). Reduced motion turns off auto-scroll.

## Adding entries

- `npm run add` needs `TMDB_API_KEY`, `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` in `.env` (local only). Pass `--pick N` when there's no terminal to prompt in.
- Entries show in file order, and new ones go first. Re-adding moves an entry to the front and keeps its rating and review. Ratings are 0.5 to 5 in half steps.
- Steam favourites (`appid`) get live hours; others use the `hours` in the file.
- Keep the TMDB notice at the bottom of Movies, TV shows and Anime and the IGDB credit under Favorites.
