---
paths:
  - "netlify/**"
  - "src/pages/ContactPage.jsx"
  - "src/lib/contactForm.js"
  - "src/lib/contactValidation.js"
  - "src/lib/nflPlayers.js"
  - "src/lib/currentRead.js"
  - "src/hooks/useSteamData.js"
  - "src/hooks/useWeather.js"
  - "scripts/lib/liveChecks.js"
---

# Netlify Functions and the contact form

Functions are v2: `export default async (req, context) => Response` plus `export const config`. Read env with `Netlify.env.get()`. Logic lives in `netlify/lib/*.js` and takes explicit parameters, so it can be tested without the runtime.

`npm run test:live` asks each deployed function for an answer, and runs weekly (`.github/workflows/live-check.yml`). A new function or outside service gets a check in `scripts/lib/liveChecks.js`.

## Rate limits

- The free plan allows **two code-based rules per project, and both are used** (contact and steam-proxy). A new function can't have one: lean on CDN caching instead, with `Netlify-Vary` set so query strings can't bypass the cache.
- A 429 from the platform arrives before the function runs and has an empty body. Enforcement can lag by about 10s.
- Don't add a third-party limiter that fails open: when its backend dies, nothing shows it.

## Each function

- **`GET /api/steam`** (`functions/steam-proxy.js`): always the configured `STEAM_ID`; a `steamid` parameter is ignored. Never echoes upstream bodies. Any `refresh` parameter means `no-store`. Fetching and parsing are both inside the `try` (bad JSON is a 502, a timeout a 504). The store-art lookup is optional, with its own 3s timeout.
- **`POST /api/contact`**: JSON only, same origin only, 20 KB at most. A filled honeypot (`website`) gets a fake 200. Validation is shared with the form in `src/lib/contactValidation.js`. Delivery happens only here, with no Netlify Forms, so the rate limit can't be bypassed.
- **`GET /api/nfl-players`**: trims Sleeper's ~15 MB player file, which Sleeper asks to be downloaded at most once a day. Keep the 24h CDN cache. The browser asks for it only when a lineup is opened.
- **`GET /api/reading`**: Hardcover forbids browser queries. `HARDCOVER_TOKEN` expires, and GraphQL errors arrive as a 200 with `errors`. Unset variables return 503.
- **`POST /api/finishers`**: a count in Netlify Blobs, at most one per IP per UTC day. Stores a salted hash, never the IP.
- **Weather** (`/.netlify/functions/weather`): Bellevue, WA, from Open-Meteo, including sunrise and sunset for `lib/sun.js`.

## Contact form

- The prerendered form can be written in before React replaces it. `takeOverForm` (`src/lib/contactForm.js`) carries the text, focus, cursor and scroll over.
- State lives in `src/lib/contactForm.js`, **not** in ContactPage, because the page can unmount while a send is in flight. The draft clears on success only if it still equals what was sent.
- Drafts are mirrored to `sessionStorage`. Tests call `resetContactForm()` in `beforeEach`.
- **Every local submit sends a real email.** The `onboarding@resend.dev` sender only delivers to the Resend account's own address.
