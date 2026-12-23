# Agent Instructions

`CLAUDE.md` has the rules for every change and lists a guide for each area in `.claude/rules/`. Read it, and the guide for the area you're changing; this file covers only the essentials.

## Local Development

Run the development server with `netlify dev`, not `npm run dev`:

```bash
netlify dev
```

`netlify dev` loads `.env`, runs the Netlify Functions (Steam, weather, reading, contact, NFL players, finishers), and proxies the Vite app at:

```text
http://localhost:8888
```

`npm run dev` starts Vite alone, so every `/api/*` call fails and the pages that use them show their fallback states.

## Before calling a change done

```bash
npm run verify
```

It runs lint, unit tests, the build and the browser suite (Playwright), then lists the manual checks the changed files call for. `.claude/skills/verify/SKILL.md` explains the failures, the screenshot gallery (`npm run shots`), and the phone and iOS Safari checks.
