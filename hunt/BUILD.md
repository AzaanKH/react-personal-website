# 10x Win Hunt: builder brief

You own ONE fix, in your own git worktree. Read CLAUDE.md, the .claude/rules file(s) for your area, .claude/skills/verify/SKILL.md and /private/tmp/claude-501/-Users-azaankhalfe--t3-worktrees-react-personal-website-t3-0dd353c2-571c1b759b1cd1ef/408d418d-7077-4d04-bcdd-bc064376432f/scratchpad/hunt/BRIEF.md (measurement rules; its "read-only repo" line doesn't apply to your own worktree).

1. Confirm your checkout is a worktree at main (8afe230); run npm ci if node_modules is missing. Create the branch named in your task.
2. Reproduce the "before" number yourself on unmodified code, N>=5, through /private/tmp/claude-501/-Users-azaankhalfe--t3-worktrees-react-personal-website-t3-0dd353c2-571c1b759b1cd1ef/408d418d-7077-4d04-bcdd-bc064376432f/scratchpad/hunt/measure.sh. If it doesn't reproduce, stop and say so; a killed theory is a good result.
3. Make the smallest correct fix, in the style of the surrounding code. No new dependencies, no unrelated edits. Update the .claude/rules file if you change something it describes. Look at CHANGELOG.md's convention.
4. Add a unit or browser test that FAILS on the old code (prove it) and passes on the new.
5. Measure "after" the same way, plus the bad conditions named in your task. Report regressions too.
6. Run npm run check, then the browser suite: /private/tmp/claude-501/-Users-azaankhalfe--t3-worktrees-react-personal-website-t3-0dd353c2-571c1b759b1cd1ef/408d418d-7077-4d04-bcdd-bc064376432f/scratchpad/hunt/measure.sh env E2E_PORT=<own port over 5000> npm run verify (it may take many minutes; if it fails, check whether main fails the same way). Say exactly what ran, and which manual checks from its list were not done.
7. Commit on your branch, message ending with the line:
   Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
   Do NOT push or open a PR: the coordinator reviews and does that.

Safety: never POST /api/contact or /api/finishers on the live site, never print secrets, don't use git stash, don't touch other checkouts. No further agents. Kill your servers and browsers.

Finish with: branch, commit SHA, worktree path, before/after table (conditions, N, median, range), bad-condition results, files changed, test names, verify result, risk (high/medium/low, with why), anything a reviewer should doubt.
