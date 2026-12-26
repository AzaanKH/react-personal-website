# Running rank (desktop numbers only)

| # | PR | Win | Risk | Desktop evidence |
|---|---|---|---|---|
| 1 | #62 football-recovers | High | Medium | Back online 191.8 -> 0.8 s; hung request 180 -> 14-17 s (10.8-12.6x); hung schedule 4.6 -> 0.7 s (6.5x) |
| 2 | #61 football-prefetch (stacked on #62) | High if the visitor pauses on the TV, none on an instant click | Low to medium | 706 -> 14 ms at 300 ms RTT; up to 6 extra Sleeper requests per TV visit |

In progress: recover-dropped-connection, steam-shelves-cached, cdn-stale-while-revalidate.
Waiting: compile-shaders-async, menu-before-react, idle-look-frames, right-sized-images, shared-card-renderer.
