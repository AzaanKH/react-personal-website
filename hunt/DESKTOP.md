# Builder rules on the desktop (WSL2). These win over BUILD.md and BRIEF.md where they differ

HUNT=/home/buddy/.t3/worktrees/my-portfolio/t3-10x-win-hunt/hunt (read-only for builders)
SHARED=/home/buddy/10wh-local (not in git)

**Setup.** Your worktree starts on a copy of the hunt branch. First: `git fetch origin && git switch 10wh/<name>` (tracks origin), then `npm ci`. The hunt/ folder must never appear in your branch. Read HUNT/BUILD.md, HUNT/BRIEF.md, HUNT/handoff/<name>.md, CLAUDE.md, the matching .claude/rules file and .claude/skills/verify/SKILL.md.

**The machine**: 6 CPUs, 5 GB of memory, shared with other builders and the user.
- Everything heavy (browsers, tests, lint, builds, timing) runs as `HUNT/measure.sh <command>`: it takes the machine-wide lock and pins to 4 CPUs. Hold it under 3 minutes at a time. Never run a browser outside it. Several short runs beat one long one.
- NEVER set E2E_GPU=1 or pass GPU flags: WSL goes down. 3D is SwiftShader (software). Say so with your numbers.
- Keep scripts, logs and results in SHARED/<name>/, not /tmp (a restart wipes it) and not in the repo.
- Kill only processes you started, by PID.

**Before and after, both measured here.** Unmodified main (8afe230), already built: SHARED/main (dist/, netlify.toml, scripts/serve-dist.js; don't edit it, copy it). Your "after" is your own build. Alternate before and after runs when you can. Numbers from the Mac are hints, never evidence. N>=5 per timing, median and range. If "before" doesn't reproduce, stop and report that: a killed theory is a good result.
- Self-signed certificate for the HTTP/2 servers: SHARED/cert/{key.pem,cert.pem,spki.txt}. Never commit it.
- Playwright's Chromium 160 and WebKit 27.2 both launch. Drop Mac `executablePath`s.
- Make a measuring script finish in about a minute unless reliability needs longer.

**Checks.** Locally: `npm run check`, then only the specs you touched, or `npm run verify -- --changed` (own E2E_PORT over 5000, E2E_CPUS=4 E2E_WORKERS=1). The FULL browser suite runs on GitHub, about 5 minutes and off this machine: push your branch, `gh workflow run ci.yml --ref 10wh/<name>`, then `gh run watch <id> --exit-status` as a background command, and carry on meanwhile. It must be green on your final commit.
- Prove each new test fails on the old code: say how you ran it.

**Git.** Commit with clear messages, no "WIP:", ending with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. You may push your own 10wh/ branch (`--force-with-lease` is fine for rewording your own WIP commits). Do NOT open a PR: the coordinator reviews and opens it. No git stash. Touch no other checkout or branch.

**Privacy and safety.** The repo is public. Never commit or quote recorded Sleeper data, league IDs or managers' names: use made-up fixtures. Never print secrets or .env contents. Never POST to /api/contact or /api/finishers on the live site; only a few polite GETs there.

**No further agents.** Stop at a sensible size: finish and prove the fix, don't polish past it.

**Final report** (under 600 words): branch and SHA; the desktop before/after table (conditions, N, median, range); bad conditions tested, with results; tests added and how you saw them fail on old code; the CI run URL and result; manual checks not done; visible changes the owner must approve; risk (high/medium/low, why); what a reviewer should doubt. Say plainly if the win is under 10x.

**Line endings.** This clone has core.autocrlf=true, so checkouts may be CRLF. Before committing, check `git diff --stat origin/main...HEAD` shows only the lines you meant to change, and that shell scripts you run are LF.
