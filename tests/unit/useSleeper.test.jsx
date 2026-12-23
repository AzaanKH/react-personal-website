import { describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useSleeper } from '../../src/hooks/useSleeper'

const KEY = 'sleeper_summary_v5'
const save = (age) => localStorage.setItem(KEY, JSON.stringify({ season: '2026', weeks: [], fetchedAt: Date.now() - age }))

describe('useSleeper', () => {
  it('has settled at once with a fresh saved summary, and once Sleeper has failed with an old one', async () => {
    const fetchMock = vi.fn(async () => new Response('', { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)
    save(0)
    expect(renderHook(() => useSleeper()).result.current).toMatchObject({ settled: true, loading: false })
    expect(fetchMock).not.toHaveBeenCalled()

    save(60 * 60 * 1000)
    const { result } = renderHook(() => useSleeper())
    expect(result.current).toMatchObject({ settled: false, loading: false })
    await waitFor(() => expect(result.current.settled).toBe(true))
    expect(result.current.summary.season).toBe('2026')
    expect(result.current.error).toMatch('503')
  })

  it('forgets the saved season once there is no league', async () => {
    save(60 * 60 * 1000)
    vi.stubGlobal('fetch', vi.fn(async (url) => Response.json(url.includes('/state/') ? { season: '2027', season_type: 'pre' } : [])))
    const { result } = renderHook(() => useSleeper())
    await waitFor(() => expect(result.current).toMatchObject({ settled: true, summary: null }))
    expect(localStorage.getItem(KEY)).toBeNull()
  })
})
