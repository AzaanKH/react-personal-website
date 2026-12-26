# Building the 3D room (hunter stopped mid-batch; written by the coordinator from its logs and patches)

No branch, no builder. Status: strong prototype, not started as a fix.

Cause: three.js asks each new shader program for getProgramInfoLog on first use, which waits synchronously for the link. In a traced desktop Home load these calls dominate the block (80 + 184 + 81 + 175 + 137 + 93 + 162 ms and more). Everything runs in one long task.

Fix sketch: `renderer.compileAsync` before the first draw and before each late .glb model is added; reveal the canvas when ready. `room-build/prototype-C.patch` is the latest version, B the earlier one.

Metal, M1 Pro, `--cold` (shader cache empty: a first visit), N=5, median (range):

| | Today | Prototype |
|---|---|---|
| Home, desktop: longest task in the build | 852 ms (847-937) | 158 ms (157-169), B |
| Home, desktop: room ready | 923 ms | 573 ms, B |
| Home, desktop: long tasks after ready, sum | 696 ms | 128 ms, B |
| Home, phone, 4x CPU: longest task in the build | 1331 ms (1290-1400) | 427 ms (423-438), C |
| Home, phone, 4x CPU: room ready | 1658 ms (1583-1714) | 1322 ms (1298-1406), C |
| Home, phone, 4x CPU: long tasks after ready, sum | 844 ms (832-858) | 60 ms (56-111), C (14x) |
| Home, phone, 4x CPU: longest after ready | 594 ms (573-596) | 56 ms (54-60), C (10.6x) |

/room, phone, 4x CPU, cold, today: longest 1275 ms, after ready 715 ms. Its prototype number was not taken (N/A in the logs).
Warm shader cache today (batch1): phone 4x build 625 ms, after ready 57 ms; desktop /room 169 ms. So the gain is on FIRST visits.
SwiftShader today, Home desktop: build 193 ms, but 7.1 s of long tasks after ready, longest 1.4 s. That is drawing, not linking.

Unmeasured: C on desktop, C with a warm cache (does it slow repeat visits?), C on /room, C on SwiftShader, look switching, .glb cards, breakpoint rebuilds, WebKit, slow model downloads.
Risks: `ready` becomes async, so unmount, keptRoom handover, context loss and look changes during compile need care; compileAsync needs KHR_parallel_shader_compile to help; models compiled before `looks.dress()` may compile twice.
On the desktop: WSL has no Metal and E2E_GPU must stay unset, so SwiftShader is all there is, and shader linking there may not behave the same way. If "before" doesn't show the stall, don't claim a number; ask for a real-GPU or phone check instead.
