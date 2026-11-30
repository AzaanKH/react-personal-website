import { getStore } from '@netlify/blobs'
import { handleFinishersRequest } from '../lib/finishers.js'

export default async (req, context) =>
  handleFinishersRequest(req, {
    // Strong consistency so a finish shows up on the next read.
    store: getStore({ name: 'room', consistency: 'strong' }),
    ip: context.ip,
    // Any long random string; changing it resets the once-a-day markers, not the count.
    salt: Netlify.env.get('FINISHERS_SALT') || 'room-finishers',
  })

// No platform rateLimit: the free plan's two rules are used by contact and steam-proxy.
// The handler allows one counted finish per visitor per day instead.
export const config = {
  path: '/api/finishers',
}
