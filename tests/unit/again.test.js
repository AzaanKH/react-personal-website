import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { again, siteAnswers } from '../../src/lib/again'

let online
const setHidden = (hidden) => Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(window, 'stop').mockImplementation(() => {})
  online = false
  vi.stubGlobal('fetch', vi.fn(async () => {
    if (!online) throw new TypeError('Failed to fetch')
    return new Response()
  }))
})
afterEach(async () => {
  delete document.hidden
  // Lets a wait still open finish, so it isn't shared with the next test.
  online = true
  await vi.advanceTimersByTimeAsync(60_000)
  vi.useRealTimers()
})

it('asks the site once for everything that failed, then loads each again', async () => {
  const files = [1, 2, 3].map(() => vi.fn(async () => {
    if (!online) throw new Error('lost')
    return 'here'
  }))
  const results = Promise.all(files.map((load) => again(load)))
  await vi.advanceTimersByTimeAsync(3000)
  expect(fetch).toHaveBeenCalledTimes(2)
  online = true
  await vi.advanceTimersByTimeAsync(4000)
  expect(await results).toEqual(['here', 'here', 'here'])
  expect(fetch).toHaveBeenCalledTimes(3)
  for (const load of files) expect(load).toHaveBeenCalledTimes(2)
})

it('asks at most twice a minute in a long outage, never while hidden, and at once when online', async () => {
  siteAnswers()
  await vi.advanceTimersByTimeAsync(120_000)
  fetch.mockClear()
  await vi.advanceTimersByTimeAsync(600_000)
  expect(fetch).toHaveBeenCalledTimes(20)

  setHidden(true)
  fetch.mockClear()
  await vi.advanceTimersByTimeAsync(600_000)
  window.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(0)
  expect(fetch).not.toHaveBeenCalled()

  setHidden(false)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(0)
  expect(fetch).toHaveBeenCalledTimes(1)
  window.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(0)
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('stops downloads that hang when the connection has gone, and only then', async () => {
  const { stop } = window
  let fail
  const load = vi.fn(async () => 'here').mockImplementationOnce(() => new Promise((_, reject) => { fail = reject }))
  online = true
  const result = again(load)
  await vi.advanceTimersByTimeAsync(10_000)
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(stop).not.toHaveBeenCalled()
  online = false
  stop.mockImplementation(() => fail(new Error('stopped')))
  await vi.advanceTimersByTimeAsync(5000)
  expect(stop).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1000)
  expect(stop).toHaveBeenCalled()
  online = true
  await vi.advanceTimersByTimeAsync(1000)
  expect(await result).toBe('here')
})

it('gives up on a file that is gone while the site is up', async () => {
  online = true
  const load = vi.fn(async () => { throw new Error('404') })
  const result = expect(again(load)).rejects.toThrow('404')
  await vi.advanceTimersByTimeAsync(60_000)
  await result
  expect(load).toHaveBeenCalledTimes(4)
})
