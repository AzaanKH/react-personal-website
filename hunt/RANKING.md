# Running rank (desktop numbers only)

**The hunt is ending, by the owner's decision.** #62 and #71 passed the review and the Simulator and wait for the owner's OK. #64 is being fixed after its review. #65 waits for the Simulator. #70 is merged. No new PRs. Branches kept for later, without a PR: 10wh/idle-animations, 10wh/card-blur, 10wh/lineup-names.

| # | PR | Win | Risk | Desktop evidence |
|---|---|---|---|---|
| 1 | #64 steam-shelves-cached, being fixed after the review of 866857e, with the always-there "Last played" card | High for returning visitors, none on a first visit | Low to medium: the review fixes are in, but it is now a larger change (+821/-98, much of it tests) | Click to shelves: phone 747 -> 19 ms (39x), desktop 1996 -> 16; library hang 8.4 s -> 15 ms (older commit) |
| 2 | #65 recover-dropped-connection, final 7a754b2, waiting for the iOS Simulator (fad8fdc's reload recovered 0 of 31 there) | High when a connection drops while loading, none otherwise | Low to medium: a page can reload itself once | 6 s drop while loading, 12 visits per browser: page 2 -> 12 (Chromium), 2 -> 11 (WebKit); room 2 -> 10 and 2 -> 11; healthy load unchanged |
| 3 | #62 football-recovers, final 39ac3bb | High | Low to medium: it replaces the polling code; more requests in some outages, and a return visit waits for a late schedule | Back online 192 -> 0.3 s; hung request 180 -> 14.4 s (12.5x); late schedule and stalled week 1505 -> 1030 ms |
| 4 | #61 football-prefetch (stacked on #62), d7f5273, on hold | High if the visitor pauses about 3 s at the TV, none on a quick click | Medium: the reviewer advises leaving it (12.7 s against 6.1 s when opened during a slow early request; a final result hidden for almost 3 min) | 705 -> 14 ms at 300 ms RTT; 6 extra Sleeper requests once, only for a visitor with no saved score who stays at the TV |
| 5 | **Merged** (8f0d483) #66 menu-before-react | Medium (4-5x) | Low to medium | Navigation to menu open: 4G 2282 -> 577 ms, 3G 7855 -> 1464 ms. |
| 6 | **Merged** (a8efbe6) #68 idle-look-frames | Medium: about 100x, but only without a GPU and in Anime or Pixel | Low (independent review: merge) | Click to paint, software 3D: Anime 2196 -> 16 ms, Pixel 1564 -> 16 ms. |
| 7 | #63 cdn-stale-while-revalidate | Low to medium: about 1.5x normally, more with a slow upstream or after days without visits | Medium | Deploy preview, Steam profile: miss 330 ms, expired but served old 223 ms, 5 of 5 from the cache |
| 8 | **Merged** (f7e1e53) #67 right-sized-images | Low to medium (3x fewer bytes at best) | Low | PS4 card 616 -> 201 KB, 19.0 -> 7.4 s on 3G; Steam shelves 1302 -> 850 KB; /projects direct 144 -> 41 KB |
| 9 | **Merged** (bccf4cc) #69 shared-card-renderer | Low: 2-5x in software 3D, probably about 50 ms a card on a real GPU | Low to medium | Later cards, tap to ready: WebKit 719 -> 344 ms, Chromium 1705 -> 342 ms. The suspected lost Room never reproduced (0 of 27) |
| 10 | #71 room-redraws, final dd507ba | Medium: about 2x in software 3D, perhaps nothing on a fast GPU | Low to medium | Link back to Home, phone, software 3D 4335 -> 2105 ms (651 -> 591 with GPU drawing skipped, ranges overlap); full redraws 8 -> 3 |
| 11 | **Merged** (226f8ec) #70 room-reuse | Low to medium: few visitors cross the breakpoint | Low (independent review: merge) | Draw issued 234 -> 27.5 ms (8.5x), pixels 1473 -> 1253 ms in software 3D; uploads 26.5 -> 4.1 MB |

Merged 2026-12-26 at the user's request: #67, #66, #69. Measure new work against main bccf4cc. #61, #62, #64, #65 and #68 merge main in before they are final; only #65 conflicts (routing.md, netlify.toml). #63 stays as it is.

Round 2, being built: reuse the room across the phone breakpoint (draw issued 278 -> 28 ms, pixels only 1.2x sooner in software 3D), player names before the lineup click (1823 -> 18 ms with an empty CDN cache), and the redundant redraws below. Round 2 findings: returning to Home draws the room 5 times (phone 4.4 -> 1.3 s in software 3D, 1.5x without GPU drawing), one redraw for posters arriving together (longest task 1727 -> 856 ms).

#68 is merged too (main is a8efbe6; measure against it). Suggested order next: #70, then #71 once fixed.

Known leftovers in #68, none blocking: a full redraw during an idle loop doesn't always clear the slow-frame count; a hidden-tab gap can count as the third slow frame; turning reduced motion off while the scene is idle doesn't wake it (main too).

Parked, no PR: compile-shaders-async. On this machine shader link waits are 7-16 ms of a 260-830 ms build task and 0 after the room appears (N=5), so nothing can be proven here. SwiftShader has no KHR_parallel_shader_compile. The Mac's 594 -> 56 ms needs a real GPU to confirm. The prototype also linked 8 programs instead of 6.
