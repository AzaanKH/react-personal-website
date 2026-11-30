import { describe, expect, it } from 'vitest'
import { COUNT_KEY, handleFinishersRequest, visitorKey } from '../../netlify/lib/finishers.js'

// In-memory stand-in for a Netlify Blobs store, with etags for conditional writes.
function memoryStore() {
  const data = new Map()
  let version = 0
  return {
    data,
    async get(key) {
      return data.has(key) ? data.get(key).value : null
    },
    async getWithMetadata(key) {
      if (!data.has(key)) return null
      const { value, etag } = data.get(key)
      return { data: JSON.parse(value), etag }
    },
    async set(key, value, { onlyIfNew } = {}) {
      if (onlyIfNew && data.has(key)) return { modified: false }
      data.set(key, { value, etag: `e${++version}` })
      return { modified: true }
    },
    async setJSON(key, value, { onlyIfMatch, onlyIfNew } = {}) {
      const current = data.get(key)
      if (onlyIfNew && current) return { modified: false }
      if (onlyIfMatch && current?.etag !== onlyIfMatch) return { modified: false }
      data.set(key, { value: JSON.stringify(value), etag: `e${++version}` })
      return { modified: true }
    },
    async delete(key) {
      data.delete(key)
    },
  }
}

const post = (body = { finished: true }, headers = {}) =>
  new Request('https://example.com/api/finishers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })

describe('finishers function', () => {
  it('starts at zero', async () => {
    const res = await handleFinishersRequest(new Request('https://example.com/api/finishers'), { store: memoryStore(), ip: '1.2.3.4', salt: 's' })
    expect(await res.json()).toEqual({ count: 0 })
  })

  it('counts a finish once per visitor per day', async () => {
    const store = memoryStore()
    const now = new Date('2026-11-29T12:00:00Z')
    const first = await handleFinishersRequest(post(), { store, ip: '1.2.3.4', salt: 's', now })
    expect(await first.json()).toEqual({ count: 1, counted: true })
    const again = await handleFinishersRequest(post(), { store, ip: '1.2.3.4', salt: 's', now })
    expect(await again.json()).toEqual({ count: 1, counted: false })
    const other = await handleFinishersRequest(post(), { store, ip: '5.6.7.8', salt: 's', now })
    expect(await other.json()).toEqual({ count: 2, counted: true })
    const nextDay = await handleFinishersRequest(post(), { store, ip: '1.2.3.4', salt: 's', now: new Date('2026-11-30T12:00:00Z') })
    expect(await nextDay.json()).toEqual({ count: 3, counted: true })
  })

  it('counts concurrent finishes from one visitor once', async () => {
    const store = memoryStore()
    const options = { store, ip: '1.2.3.4', salt: 's', now: new Date('2026-11-29T12:00:00Z') }
    const results = await Promise.all([handleFinishersRequest(post(), options), handleFinishersRequest(post(), options)])
    const bodies = await Promise.all(results.map((res) => res.json()))
    expect(bodies.filter((body) => body.counted)).toHaveLength(1)
    expect((await store.getWithMetadata(COUNT_KEY)).data.count).toBe(1)
  })

  it('lets a visitor retry after the count write fails', async () => {
    const store = memoryStore()
    const options = { store, ip: '1.2.3.4', salt: 's', now: new Date('2026-11-29T12:00:00Z') }
    const realSetJSON = store.setJSON
    store.setJSON = async () => {
      throw new Error('blobs down')
    }
    expect((await handleFinishersRequest(post(), options)).status).toBe(503)
    store.setJSON = realSetJSON
    expect(await (await handleFinishersRequest(post(), options)).json()).toEqual({ count: 1, counted: true })
  })

  it('never stores the IP itself', async () => {
    const store = memoryStore()
    await handleFinishersRequest(post(), { store, ip: '1.2.3.4', salt: 's' })
    for (const key of store.data.keys()) expect(key).not.toContain('1.2.3.4')
    expect(await visitorKey('1.2.3.4', 's', new Date('2026-11-29T00:00:00Z'))).toMatch(/^visitor\/2026-11-29\/[0-9a-f]{64}$/)
  })

  it('retries when another write lands first', async () => {
    const store = memoryStore()
    await store.setJSON(COUNT_KEY, { count: 5 })
    const realGet = store.getWithMetadata
    let raced = false
    store.getWithMetadata = async (key) => {
      const result = await realGet(key)
      if (!raced) {
        raced = true
        await store.setJSON(COUNT_KEY, { count: 6 })
      }
      return result
    }
    const res = await handleFinishersRequest(post(), { store, ip: '9.9.9.9', salt: 's' })
    expect(await res.json()).toEqual({ count: 7, counted: true })
  })

  it('rejects bad requests', async () => {
    const options = { store: memoryStore(), ip: '1.2.3.4', salt: 's' }
    expect((await handleFinishersRequest(post({ finished: false }), options)).status).toBe(400)
    expect((await handleFinishersRequest(post(undefined, { Origin: 'https://evil.example' }), options)).status).toBe(403)
    expect((await handleFinishersRequest(new Request('https://example.com/api/finishers', { method: 'DELETE' }), options)).status).toBe(405)
    const text = new Request('https://example.com/api/finishers', { method: 'POST', body: 'x', headers: { 'Content-Type': 'text/plain' } })
    expect((await handleFinishersRequest(text, options)).status).toBe(415)
  })
})
