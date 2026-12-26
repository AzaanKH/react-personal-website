import { handleReadingRequest } from '../lib/reading.js'

export default async (req) =>
  handleReadingRequest(req, {
    token: Netlify.env.get('HARDCOVER_TOKEN'),
    userId: Netlify.env.get('HARDCOVER_USER_ID'),
  })

// No platform rate limit: the free plan's two rules are used by contact and steam-proxy.
// Good answers are CDN-cached and the cache key ignores the query string, so visits are
// served by the CDN. Errors aren't: browsers keep those for five minutes instead.
export const config = {
  path: '/api/reading',
}
