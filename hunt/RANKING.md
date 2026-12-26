# Running rank (desktop numbers only)

| # | PR | Win | Risk | Desktop evidence |
|---|---|---|---|---|
| 1 | #64 steam-shelves-cached | High for returning visitors, none for Most played on a first visit | Low to medium (visible changes) | Click to Recently played: phone 748 -> 15 ms (50x), desktop 1561 -> 15; library hang 8.3 s -> 15 ms |
| 2 | #65 recover-dropped-connection | High | Medium | 6 s drop while loading: page and room 4 of 24 -> 24 of 24 (6x), every file 0 -> 23 of 24 |
| 3 | #62 football-recovers | High | Medium | Back online 191.8 -> 0.8 s; hung request 180 -> 14-17 s (10.8-12.6x); hung schedule 4.6 -> 0.7 s (6.5x) |
| 4 | #61 football-prefetch (stacked on #62) | High if the visitor pauses on the TV, none on an instant click | Low to medium | 706 -> 14 ms at 300 ms RTT; up to 6 extra Sleeper requests per TV visit |
| 5 | **Merged** (8f0d483) #66 menu-before-react | Medium (4-5x) | Low to medium | Navigation to menu open: 4G 2282 -> 577 ms, 3G 7855 -> 1464 ms. |
| 6 | #68 idle-look-frames | Medium: about 100x, but only without a GPU and in Anime or Pixel | Low to medium | Click to paint, software 3D: Anime 1876 -> 16 ms, Pixel 1464 -> 16 ms. Conflicts with #64 (a test file) |
| 7 | #63 cdn-stale-while-revalidate | Low to medium: about 1.5x normally, more with a slow upstream or after days without visits | Medium | Deploy preview, Steam profile: miss 330 ms, expired but served old 223 ms, 5 of 5 from the cache |
| 8 | **Merged** (f7e1e53) #67 right-sized-images | Low to medium (3x fewer bytes at best) | Low | PS4 card 616 -> 201 KB, 19.0 -> 7.4 s on 3G; Steam shelves 1302 -> 850 KB; /projects direct 144 -> 41 KB |
| 9 | **Merged** (bccf4cc) #69 shared-card-renderer | Low: 2-5x in software 3D, probably about 50 ms a card on a real GPU | Low to medium | Later cards, tap to ready: WebKit 719 -> 344 ms, Chromium 1705 -> 342 ms. The suspected lost Room never reproduced (0 of 27) |

Merged 2026-12-26 at the user's request: #67, #66, #69. Measure new work against main bccf4cc. #61, #62, #64, #65 and #68 merge main in before they are final; only #65 conflicts (routing.md, netlify.toml). #63 stays as it is.

Round 2, no PR yet: returning to Home draws the room 5 times (phone 4.4 -> 1.3 s in software 3D, 1.5x without GPU drawing), one redraw for posters arriving together (longest task 1727 -> 856 ms).

Parked, no PR: compile-shaders-async. On this machine shader link waits are 7-16 ms of a 260-830 ms build task and 0 after the room appears (N=5), so nothing can be proven here. SwiftShader has no KHR_parallel_shader_compile. The Mac's 594 -> 56 ms needs a real GPU to confirm. The prototype also linked 8 programs instead of 6.
