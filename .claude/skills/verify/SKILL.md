---
name: verify
description: Check a change to this portfolio before calling it done - the automated suite, screenshots, and the phone and iOS Safari checks automated tests can't do. Use at the end of any change to the site, or when asked to verify, test, check on mobile or iOS, or look for regressions.
---

# Verifying a change

The site's bugs have mostly been ones jsdom can't see: iOS Safari behaviour, focus after a tap or Escape, layout at narrow widths, contrast, the CSP blocking something, and docs that drifted from the code. The checks below are layered by what each can see; finish with the report at the end.

## 1. Automated: `npm run verify`

Runs lint, unit tests, the build, and the browser suite, then prints a summary and a list of manual checks picked from the files changed against `origin/main`. While iterating, use `npm run verify -- --quick` (lint and unit only), `npm run verify -- --changed` (plus the browser specs that cover the changed files, Chromium only) or `npm run test:e2e -- <spec> --project=desktop-chromium`. Each step's output stays in `test-results/verify/`.

Reading a browser-suite failure:

- `page-problems` in the failure output is what the page itself reported: an uncaught error, a console error, or `CSP: <directive> blocked <url>`. A CSP line means `netlify.toml` needs the host (`connect-src` for an API the browser calls, `img-src`/`font-src`/`style-src` for assets), or an inline script's hash changed.
- axe failures list the rule, impact and selectors. Contrast failures name the element; fix the colour token in `src/index.css`, not the one element, and recheck both themes.
- `npx playwright show-report` has every failure's screenshot and trace; `npx playwright show-trace <trace.zip>` steps through one.
- A Room test timing out under load is usually WebGL drawn on the CPU, not the app: rerun it alone (`-g "deep link" --project=desktop-chromium`) before treating it as a bug.
- A key press or click that did nothing, in a test that passes alone: the page may have moved the focus a frame later, and that frame came late. Wait for the page's own focus (`toBeFocused()`) before the test moves it.
- "dist/ is older than ..." means the build is out of date: `npm run test:e2e` builds, a bare `npx playwright test` doesn't. "already used" about the port means another run or checkout is on it (`E2E_PORT` picks another).

If the suite reports `WebKit projects skipped`, Safari coverage didn't run. Say so in the report; `sudo npx playwright install-deps webkit` adds it. CI runs WebKit regardless, in Playwright's Docker image: after updating `@playwright/test`, set the same version in `.github/workflows/ci.yml`.

If motion changed, check it against `.agents/skills/review-animations/SKILL.md`. Read the file: only the user can start that skill, with `/review-animations`.

## 2. Look at it: `npm run shots`

For any visual change, take screenshots and look at the pages you touched, both themes, phone and desktop. Read the PNGs under `test-results/shots/<project>/` directly, or open `test-results/shots/index.html`. Check what the tests can't judge: alignment, wrapping, truncated text, things overlapping, and whether the change looks intended. `npm run shots -- -g room` limits it to matching pages.

For a change to the Room's styles, sky or light, `npm run looks -- "room anime"` does the same for every style and sky, into `test-results/looks/`.

## 3. On a phone

Emulation runs our code at phone sizes with touch events; it is not iOS Safari. When the change touches layout, CSS, motion, focus, the header, dialogs or the Room, check it on the iOS Simulator on the linked Mac (T3 Code device tools), or on a real phone with `npm run phone` (it prints the URL, and the WSL steps when needed). Debug a real device with Safari's Develop menu on a Mac (iOS) or `chrome://inspect` (Android).

**The iOS Safari workflow first:** `gh workflow run ios.yml --ref <branch>`. It opens the build in iPhone Safari in the Simulator (`npm run ios`, `scripts/ios.js`) and checks the menu, Safari's bars, the Room, Reduce Motion and every page's fit. Look at the screenshots in the run's `ios-safari` artifact: they show Safari's own bars. It takes about 25 minutes, longer when GitHub is short of Macs, and isn't a required check. It has iOS 26: Apple's driver can't open iOS 27 simulators yet, so `npm run ios` on a Mac needs an older one, and iOS 27 needs the T3 Code device tools.

It can't rotate the phone, swipe from the edge, tell whether a tapped field zooms the page, or judge how motion feels. Check those by hand when the change touches them.

What to look at on iOS Safari, each from a bug this site has shipped:

- **Taps**: a tapped link or button doesn't take focus in Safari. Menus and popovers must not close on blur alone (the menu closed and the tap landed on the page underneath), and nothing should show a focus ring after a tap.
- **Theme and bars**: switch theme on a page and with a Room card open. The status bar and bottom toolbar follow `theme-color` and the page background; they should change together, at the end of the wipe.
- **Fades and reduced motion**: with Reduce Motion on, pages and cards appear without blank frames.
- **Leaving the Room**: the next page isn't drawn too high or under the header (Safari kept `:has()` matches a frame late).
- **Heavy work**: the Room's 3D and card stages start after their entrance animations, so the animation doesn't stall on the first frame.
- **Edges**: fixed elements clear the notch and home indicator in portrait and landscape; inputs don't zoom the page on focus; a scroll inside a card doesn't scroll the page behind it.

## 4. Report

Say what ran and what it found: the `npm run verify` summary, which projects ran (with or without WebKit), the screenshots you looked at, and the phone checks you did. List the manual checks from the summary that you did not do, so the user knows what's left.
