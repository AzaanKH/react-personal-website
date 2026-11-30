// How many people have found all six secrets in the room (/room). One number in Netlify
// Blobs, plus a marker per visitor per day so the same person can't run it up.
//
// The free plan's two platform rate-limit rules are already used (contact, steam-proxy),
// so this limits itself: one counted finish per IP per UTC day. IPs are never stored,
// only a salted SHA-256 of IP + day, and the markers are only read back, never listed.

export const COUNT_KEY = 'finishers'
const MAX_BODY_BYTES = 2_000
const MAX_WRITE_ATTEMPTS = 4

function json(body, status, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

function isCrossOrigin(req) {
  const origin = req.headers.get('origin')
  if (!origin) return false
  try {
    return new URL(origin).host !== new URL(req.url).host
  } catch {
    return true
  }
}

export async function visitorKey(ip, salt, now = new Date()) {
  const day = now.toISOString().slice(0, 10)
  const bytes = new TextEncoder().encode(`${salt}:${day}:${ip}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
  return `visitor/${day}/${hex}`
}

async function readCount(store) {
  const entry = await store.getWithMetadata(COUNT_KEY, { type: 'json' })
  return { count: Number.isInteger(entry?.data?.count) ? entry.data.count : 0, etag: entry?.etag ?? null }
}

// Adds one, retrying when another finish lands between our read and write.
async function increment(store) {
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt += 1) {
    const { count, etag } = await readCount(store)
    const next = count + 1
    const condition = etag ? { onlyIfMatch: etag } : { onlyIfNew: true }
    const result = await store.setJSON(COUNT_KEY, { count: next }, condition)
    if (result?.modified !== false) return next
  }
  throw new Error('Too much contention on the finisher count')
}

// `store` is a Netlify Blobs store (or a test double with getWithMetadata/get/set/setJSON).
export async function handleFinishersRequest(req, { store, ip, salt, now = new Date() }) {
  if (req.method === 'GET') {
    try {
      const { count } = await readCount(store)
      // Cached briefly at the CDN: the number only needs to be roughly current.
      return json({ count }, 200, { 'Netlify-CDN-Cache-Control': 'public, max-age=60, stale-while-revalidate=300' })
    } catch {
      return json({ error: 'Count unavailable' }, 503)
    }
  }

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, { Allow: 'GET, POST' })
  if (isCrossOrigin(req)) return json({ error: 'Cross-origin requests are not allowed' }, 403)
  if (!req.headers.get('content-type')?.includes('application/json')) return json({ error: 'Expected application/json' }, 415)

  const raw = await req.text()
  if (raw.length > MAX_BODY_BYTES) return json({ error: 'Too large' }, 413)
  let payload
  try {
    payload = JSON.parse(raw)
  } catch {
    return json({ error: 'Invalid JSON' }, 400)
  }
  if (payload?.finished !== true) return json({ error: 'Nothing to count' }, 400)

  try {
    // Claim today's marker first, atomically: a second request from the same visitor
    // (even a concurrent one) finds it taken and doesn't count. If the increment then
    // fails, the marker is released so the visitor's retry can count.
    const marker = ip ? await visitorKey(ip, salt, now) : null
    if (marker) {
      const claim = await store.set(marker, '1', { onlyIfNew: true })
      if (claim?.modified === false) {
        const { count } = await readCount(store)
        return json({ count, counted: false }, 200)
      }
    }
    let count
    try {
      count = await increment(store)
    } catch (error) {
      if (marker) await store.delete(marker).catch(() => {})
      throw error
    }
    return json({ count, counted: true }, 200)
  } catch {
    return json({ error: 'Count unavailable' }, 503)
  }
}
