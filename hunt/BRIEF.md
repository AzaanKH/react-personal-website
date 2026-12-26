# 10x Win Hunt: shared brief

Repo: /Users/azaankhalfe/.t3/worktrees/react-personal-website/t3-0dd353c2-571c1b759b1cd1ef (main at 8afe230, already built into dist/). Portfolio SPA with a three.js room, Netlify Functions.
Read CLAUDE.md and the .claude/rules/*.md for your area. The site has already been tuned; obvious things were probably done on purpose.

Goal: find RUNTIME wins of 10x or more on a metric a visitor (or the owner's quota) really feels. Also report real wins below 10x, honestly labelled.

Rules
- Measure what happens today first. No number, no theory. Then prove the cause by a cheap experiment (stub it, cap it, patch a COPY) and measure again.
- Hunters: the repo checkout is READ-ONLY. Do not edit, build, commit, push or open PRs. To experiment, clone/copy to /private/tmp/claude-501/-Users-azaankhalfe--t3-worktrees-react-personal-website-t3-0dd353c2-571c1b759b1cd1ef/408d418d-7077-4d04-bcdd-bc064376432f/scratchpad/hunt/<your-name>/ (rsync without .git and node_modules, symlink node_modules).
- Every timing run goes through /private/tmp/claude-501/-Users-azaankhalfe--t3-worktrees-react-personal-website-t3-0dd353c2-571c1b759b1cd1ef/408d418d-7077-4d04-bcdd-bc064376432f/scratchpad/hunt/measure.sh <command> : a machine-wide lock, as other agents share the 8 cores. Hold it for under 3 minutes at a time. Byte, call and allocation counts don't need it. At least 5 runs per timing; report median and range.
- scripts/serve-dist.js does NOT compress, Netlify does: for slow-network numbers put gzip/brotli in front (small server of your own) or you overstate transfer by ~3x. Use your own free port (>5000), never 4173/4273.
- Browsers: @playwright/test from the repo's node_modules. Headless Chromium draws WebGL in software (SwiftShader): a proxy for a very weak GPU, not a normal one. For real GPU use args --use-angle=metal --enable-gpu and check the renderer string. State which.
- Bad conditions matter: 4-6x CPU throttle, slow 3G/4G, offline or dropped connection mid-load, huge data (hundreds of games, 18-week season, large leagues), hidden tab, reduced motion.
- Live site https://azaankhalfe.netlify.app : a few polite GETs only. NEVER POST /api/contact (sends a real email) or /api/finishers. Never use ?refresh on /api/steam more than twice. No load tests on it or third parties. Never print secrets or .env contents.
- Don't spawn further agents. Kill your servers and browsers when done.
- A microbenchmark ratio is not a win if the absolute cost is imperceptible. Give absolute numbers.

Report (under 500 words): for each finding: metric, today's number with conditions and N, proven cause with file:line, experiment result, fix sketch, risk, confidence. Then list what you measured and ruled out, with numbers. Save scripts in your folder and give paths.
