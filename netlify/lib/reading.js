// What Azaan is reading, from Hardcover (hardcover.app), for Home's "currently reading"
// corner and the book cards in /room. Hardcover's API must be called server-side (its
// tokens are personal access tokens, and its docs forbid running queries in a browser),
// so this function asks once and Netlify's CDN holds the answer for an hour: the
// function runs about 24 times a day however many people visit. Free plan limits are
// 5,000 requests a day and 60 a minute.
//
// The token needs read access to the library and the catalog only (scopes
// `read:library:public` and `read:catalog:data`). The query filters by user id instead
// of asking `me`, so it doesn't need `read:me` either.
const API_URL = 'https://api.hardcover.app/v1/graphql'
const UPSTREAM_TIMEOUT_MS = 8000
export const CDN_MAX_AGE = 60 * 60
// Errors and a missing setup are cached briefly, so a broken token can't turn every
// visit into a Hardcover request.
const ERROR_CDN_MAX_AGE = 5 * 60

// status_id 2 is "Currently Reading". The most recently updated one wins, and its latest
// read-through gives the page you're on.
export const READING_QUERY = `query CurrentlyReading($userId: Int!) {
  user_books(
    where: { user_id: { _eq: $userId }, status_id: { _eq: 2 } }
    order_by: { updated_at: desc }
    limit: 1
  ) {
    book {
      title
      slug
      pages
      contributions { contribution author { name } }
    }
    edition { pages }
    user_book_reads(order_by: { id: desc }, limit: 1) { progress_pages }
  }
}`

// "A", "A and B", "A, B, and C": the same style as BOOKS in src/data/room.js.
export function joinNames(names) {
  if (names.length <= 2) return names.join(' and ')
  return `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`
}

// One user_books row → what the site shows. Progress is a whole percent, or null when
// Hardcover has no page count or no page logged.
export function toReading(userBook) {
  const book = userBook?.book
  if (!book?.title) return null

  // Authors only: `contribution` is null or "Author" for them, and names a translator,
  // illustrator, or narrator otherwise (The Three-Body Problem lists Ken Liu, its translator).
  const authors = (book.contributions ?? []).filter((c) => c?.contribution == null || c.contribution === 'Author')
  const names = [...new Set(authors.map((c) => c?.author?.name).filter(Boolean))]
  const pages = userBook.edition?.pages || book.pages
  const onPage = userBook.user_book_reads?.[0]?.progress_pages
  const progress = pages > 0 && onPage != null
    ? Math.min(100, Math.max(0, Math.round((onPage / pages) * 100)))
    : null

  return {
    title: book.title,
    by: names.length ? joinNames(names) : null,
    url: book.slug ? `https://hardcover.app/books/${encodeURIComponent(book.slug)}` : null,
    progress,
  }
}

function json(body, status, cdnMaxAge) {
  const headers = { 'Cache-Control': 'no-store' }
  if (cdnMaxAge) {
    // Browsers keep it briefly too; src/lib/currentRead.js adds its own hour in localStorage.
    headers['Cache-Control'] = `public, max-age=${Math.min(cdnMaxAge, 300)}`
    headers['Netlify-CDN-Cache-Control'] = `public, durable, max-age=${cdnMaxAge}, stale-while-revalidate=${CDN_MAX_AGE * 24}`
    // No query param selects a different answer, so `?anything` can't bypass the cache.
    headers['Netlify-Vary'] = 'query=none'
  }
  return Response.json(body, { status, headers })
}

export async function handleReadingRequest(req, { token, userId, fetchImpl = fetch } = {}) {
  if (req.method !== 'GET') {
    return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } })
  }

  const id = Number.parseInt(userId, 10)
  if (!token || !Number.isSafeInteger(id)) {
    console.error('reading: HARDCOVER_TOKEN or HARDCOVER_USER_ID is not set')
    return json({ error: 'Reading status is not configured' }, 503, ERROR_CDN_MAX_AGE)
  }

  let body
  try {
    const upstream = await fetchImpl(API_URL, {
      method: 'POST',
      headers: {
        // Hardcover shows the token with or without the scheme; accept either.
        authorization: /^Bearer /i.test(token) ? token : `Bearer ${token}`,
        'content-type': 'application/json',
        // Hardcover asks scripts to describe themselves.
        'user-agent': 'portfolio-reading-corner/1.0 (personal site, hourly)',
      },
      body: JSON.stringify({ query: READING_QUERY, variables: { userId: id } }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
    if (!upstream.ok) {
      // 401: expired or wrong token (they expire); 403: a missing scope.
      console.error(`reading: Hardcover returned ${upstream.status}`)
      return json({ error: 'Hardcover API error', upstreamStatus: upstream.status }, 502, ERROR_CDN_MAX_AGE)
    }
    body = await upstream.json()
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError'
    console.error(`reading: ${timedOut ? 'timed out' : 'request failed'}`, error?.message)
    return json({ error: timedOut ? 'Hardcover API timed out' : 'Hardcover API unreachable' }, timedOut ? 504 : 502, ERROR_CDN_MAX_AGE)
  }

  // GraphQL errors come back as 200 with an `errors` array (a renamed field, a scope).
  const rows = body?.data?.user_books
  if (body?.errors || !Array.isArray(rows)) {
    console.error('reading: Hardcover returned GraphQL errors', JSON.stringify(body?.errors ?? body)?.slice(0, 500))
    return json({ error: 'Hardcover API returned an invalid response' }, 502, ERROR_CDN_MAX_AGE)
  }

  // `reading: null` is a real answer: nothing is marked Currently Reading.
  return json({ reading: toReading(rows[0]), timestamp: new Date().toISOString() }, 200, CDN_MAX_AGE)
}
