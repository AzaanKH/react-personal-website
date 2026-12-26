import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { again } from '../../src/lib/again'

let answer
const site = () => new Response('', { headers: { 'Content-Type': 'image/svg+xml' } })
const offline = () => { throw new TypeError('Failed to fetch') }

beforeEach(() => {
  vi.useFakeTimers()
  answer = offline
  vi.stubGlobal('fetch', vi.fn(async () => answer()))
})
afterEach(() => vi.useRealTimers())

it('asks the site once for everything that failed, then loads each again', async () => {
  const files = [1, 2, 3].map(() => vi.fn(async () => {
    if (answer !== site) throw new Error('lost')
    return 'here'
  }))
  const results = Promise.all(files.map((load) => again(load)))
  await vi.advanceTimersByTimeAsync(3000)
  expect(fetch).toHaveBeenCalledTimes(2)
  answer = site
  await vi.advanceTimersByTimeAsync(4000)
  expect(await results).toEqual(['here', 'here', 'here'])
  expect(fetch).toHaveBeenCalledTimes(3)
  for (const load of files) expect(load).toHaveBeenCalledTimes(2)
})

it.each([
  ['the site is down for good', offline, 10, 1],
  ['a Wi-Fi login page answers for it', () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } }), 10, 1],
  ['only this file is gone', site, 3, 4],
])('gives up when %s', async (_, reply, asked, loads) => {
  answer = reply
  const load = vi.fn(async () => { throw new Error('lost') })
  const result = expect(again(load)).rejects.toThrow('lost')
  await vi.advanceTimersByTimeAsync(600_000)
  await result
  expect(fetch).toHaveBeenCalledTimes(asked)
  expect(load).toHaveBeenCalledTimes(loads)
})

it('asks nothing when the file loads', async () => {
  expect(await again(async () => 'here')).toBe('here')
  await vi.advanceTimersByTimeAsync(60_000)
  expect(fetch).not.toHaveBeenCalled()
})
