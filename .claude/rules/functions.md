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

## CDN caching

- Good answers send `Netlify-CDN-Cache-Control` with `durable` (one copy for all edge nodes) and `stale-while-revalidate`, so visitors don't wait on another service. The first visitor after a quiet spell gets the old answer: choose the window by how wrong the page may be, `max-age` plus the window. A deploy clears the cache.
- Errors are `no-store` for the CDN, so a failed background refresh can't store an error over the old answer. Reading and weather errors are kept 5 min by the browser alone, which limits repeat requests to the service. Netlify doesn't document failed refreshes.
- Anything the browser stores is aged from the answer's own `timestamp`, not from when it arrived.

| Endpoint | Fresh | Then served old for |
|------|------|------|
| steam `profile` ("Now playing") | 1 min | 1 min |
| steam `recent` ("last two weeks") | 10 min | 1 day |
| steam `games`, `level` | 1 hour, 1 day | 7 days |
| nfl-players | 1 day | 7 days |
| reading | 1 hour | 7 days |
| weather | 15 min | 45 min |

## Each function

- **`GET /api/steam`** (`functions/steam-proxy.js`): always the configured `STEAM_ID`; a `steamid` parameter is ignored. Never echoes upstream bodies. Any `refresh` parameter means `no-store`. Fetching and parsing are both inside the `try` (bad JSON is a 502, a timeout a 504). The store-art lookup is optional, with its own 3s timeout.
- **`POST /api/contact`**: JSON only, same origin only, 20 KB at most. A filled honeypot (`website`) gets a fake 200. Validation is shared with the form in `src/lib/contactValidation.js`. Delivery happens only here, with no Netlify Forms, so the rate limit can't be bypassed.
- **`GET /api/nfl-players`**: trims Sleeper's ~15 MB player file, which Sleeper asks to be downloaded at most once a day. Keep the 24h CDN cache. The browser asks for it only when a lineup is opened.
- **`GET /api/reading`**: Hardcover forbids browser queries. `HARDCOVER_TOKEN` expires, and GraphQL errors arrive as a 200 with `errors`. Unset variables return 503.
- **`POST /api/finishers`**: a count in Netlify Blobs, at most one per IP per UTC day. Stores a salted hash, never the IP.
- **Weather** (`/.netlify/functions/weather`): Bellevue, WA, from Open-Meteo, including sunrise and sunset for `lib/sun.js`. Gives up after 5s.

## Contact form

- State lives in `src/lib/contactForm.js`, **not** in ContactPage, because the page can unmount while a send is in flight. The draft clears on success only if it still equals what was sent.
- Drafts are mirrored to `sessionStorage`. Tests call `resetContactForm()` in `beforeEach`.
- **Every local submit sends a real email.** The `onboarding@resend.dev` sender only delivers to the Resend account's own address.
