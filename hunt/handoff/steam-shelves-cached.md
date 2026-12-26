# Steam shelves show saved data (WIP)

- Branch: `10wh/steam-shelves-cached`, pushed, no PR. SHA `5ba88413ff9a043bc9936a4fcdf407c75e624e21`, on main 8afe230.
- Script: `steam-shelves-cached/room.mjs` (usage at its top). The captured Steam bodies are not copied: re-fetch them with one GET each, or use `hunt/functions/live` if it moved too.

## Done
- `src/hooks/useSteamData.js`: expired entries are kept and shown while refetching; each answer is applied and saved as it lands; `loading` is derived (an endpoint with neither an answer nor an error).
- `GamingSection.jsx`: a placeholder per shelf that keeps its space, and stays with "Could not be loaded" if the call fails; the header row is there from the start.
- `Section.jsx`: `UpdatedAt` shows a date ("Updated Dec 24") when the time isn't from today. Fantasy football uses it too.

## Numbers
Real built /room, headless Chromium 1259 on the M1 Pro GPU (Metal), 1440x900 unless "phone" (412x839), N=5, median [range] in ms, through measure.sh. Steam was mocked with live-captured bodies at the hunter's latencies: profile 330, recent 550, games 720. Time runs from the click on "PC games" (click path), or from the frame the section first exists (direct link).

| Scenario | Recently played, before | after | Most played, before | after | Shift before | after |
|---|---|---|---|---|---|---|
| returning (26 h old cache), click path | 746 [739-747] | NOT MEASURED | 746 | - | 0.039 | - |
| first visit, click path | 745 [744-746] | NOT MEASURED | 745 | - | 0.039 | - |
| returning, direct link | 743 [734-749] | 0 [0-0] | 743 | 0 | 0.037 | 0.000 |
| first visit, direct link | 743 [735-748] | 587 [564-868] | 743 | 754 [747-939] | 0.037 | 0.000 |
| returning, phone, direct | 744 [733-753] | 0 [0-0] | 744 | 0 | 0.000 | 0.000 |
| first visit, phone, direct | 744 [738-778] | 572 [571-579] | 744 | 742 [738-755] | 0.000 | 0.000 |
| returning, direct, library hangs 8 s | 8358 [8343-8368] | NOT MEASURED | never | - | 0.012 | - |
| returning, profile last (1.5 s) and playing | NOT MEASURED | 0 [0-0] | - | 0 | - | 0.000 |

- "0" means "in the same frame as the section", not 0 ms of work. The click-path "after" is the honest headline number and still has to be taken.
- The skeleton showed 5/5 before; after, 0/5 returning and 5/5 on first visits.
- First visits gain little (about 160 ms) unless a call hangs. The win is for returning visitors and hangs.
- Shift sums cover the whole page, and leave nothing out for recent input. The Shift API counts only what moves in view.
- An earlier log called the phone rows "click"; they were direct links. The script is corrected.
- The hunter's 14 ms / 569 ms figures are from their GamingSection harness and prototype, not this code.

## Tests
- `tests/unit/useSteamData.test.jsx`: 10 new cases. Run against the old hook in a copy, 6 failed: old games shown while refetching, kept when every call fails, the two-week limit, corrupt entries `{}` and `{"data":{"response":{}}}`, and each answer as it lands. The other 4 passed on the old hook too (two other corrupt entries, a refresh replacing an answer, storage unavailable): they guard behaviour, they don't prove the fix.
- `tests/unit/room.test.jsx`: one test now waits for the game's link, because the heading is there while the shelf loads.
- No test covers the GamingSection changes (placeholders, live note, no shift).

## What ran
ESLint on src and tests, those two unit files (60 passed) and the build. NOT run: the full unit suite, `npm run check`, `npm run verify`, any browser spec, WebKit, `npm run shots`, any phone or iOS Simulator check. The checkpoint said not to start a verify run.

## Left
1. "After" runs: click path (both), library hang (both). "Before" and "after": first visit with the hang, 1000 ms RTT. "Before": profile last and playing.
2. Bad conditions in a browser: every call failing or offline with an expired cache, a 3,000-game library at 6x CPU throttle (an expired library is now parsed on mount too), full storage. Unit tests cover total failure, unavailable storage, corrupt entries, unmount and refetch in flight, but only in jsdom.
3. A browser test: `/room#gaming` with a saved expired cache and delayed `/api/steam`; the shelf is there before the answers, and nothing shifts. See it fail on old code. `room.spec.js` is the place.
4. `.claude/rules/interests.md` (saved data, the age limits, answers applied as they land, kept space, live note) and `CHANGELOG.md`.
5. Look at 320-375 px, dark theme, a long game name in the live note, and the failure text in the header row. Then check, verify, and iOS.
6. Reword the commit without "WIP:".

## Decisions
- An old profile never shows past its 60 s, so it can't claim "Now playing". "Recently played" shows for up to 14 days, since its heading says "Last two weeks". Library and level have no limit.
- Offline with an old cache: the old shelves stay, with "Updated Dec 24 · Some data didn’t load."
- The profile now lands after the shelves, so a banner above them would push cards from under the pointer. The banner stays on top only if the profile was fresh on mount, or there are no recent games. Otherwise the first shelf's note reads "Now playing <game>".
- A single recent game normally has a short row. If the shelf began as a placeholder it keeps the poster row, through an empty `<li>`, so nothing below moves.
- When everything fails on a first visit, the placeholders stay and the header row carries the message, instead of the shelves collapsing to one line.
- Array and shape checks on saved entries: they no longer go away on expiry, so a bad one would crash the section on every visit.

## Known problems and doubts
- Visible design changes for the owner to approve: the live note replacing the banner on most direct visits, and one recent game looking different on first and later visits.
- Still shifts: a saved single game becoming two or more (or the reverse), a first visit with no recent games, and a title that wraps to a second line. Not measured.
- If the recent list changes order, a card can change under the pointer in the moment the answer lands. A click then opens another game's card.
- `SteamStatus` (Setup tab) is unchanged. Returning visitors should now see its card at once, but on a first visit it still appears late and pushes the equipment list down, as before. Neither was measured.
- The machine was shared: other agents' servers and browsers were running, though timing runs were serialised.
