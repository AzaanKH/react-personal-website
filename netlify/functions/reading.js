import { handleReadingRequest } from '../lib/reading.js'

export default async (req) =>
  handleReadingRequest(req, {
    token: Netlify.env.get('HARDCOVER_TOKEN'),
    userId: Netlify.env.get('HARDCOVER_USER_ID'),
  })

// No platform rate limit: the free plan's two rules are used by contact and steam-proxy.
// Responses are CDN-cached (an hour, five minutes for errors) and the cache key ignores
// the query string, so visits are served by the CDN without invoking this function.
export const config = {
  path: '/api/reading',
}
