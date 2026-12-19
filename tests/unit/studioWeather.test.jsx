import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { studioWeather } from '../../src/studio/studioWeather'
import useWeather from '../../src/hooks/useWeather'

describe('Studio in Bellevue', () => {
  it.each([
    [12, 'winter'], [2, 'winter'], [3, 'spring'], [5, 'spring'],
    [6, 'summer'], [8, 'summer'], [9, 'fall'], [11, 'fall'],
  ])('uses local month %i without a weather response', (month, expected) => {
    expect(studioWeather('auto', { temp: null }, { month }).season).toBe(expected)
  })

  it.each([
    [42, 'Clear', 'winter', 'clear'],
    [43, 'Rain', 'spring', 'rain'],
    [74, 'Fog', 'spring', 'mist'],
    [75, 'Thunderstorm', 'summer', 'rain'],
    [null, 'Snow', 'winter', 'snow'],
  ])('accounts for %s°F and %s in spring', (temp, condition, season, sky) => {
    expect(studioWeather('auto', { temp, condition }, { month: 4 })).toMatchObject({ season, sky })
  })

  it('uses local daylight for auto and keeps the manual preview independent', () => {
    const weather = { temp: 39, sunrise: [10, 30], sunset: [20] }
    expect(studioWeather('auto', weather, { at: 15 }).night).toBe(false)
    expect(studioWeather('auto', weather, { at: 20 }).night).toBe(true)
    expect(studioWeather('summer', weather, { at: 20 })).toEqual({ season: 'summer', sky: 'clear', night: false })
  })

  it('uses the Seattle hour while sunrise and sunset are unavailable', () => {
    expect(studioWeather('auto', {}, { hour: 1 }).night).toBe(true)
    expect(studioWeather('auto', {}, { hour: 12 }).night).toBe(false)
    expect(studioWeather('auto', {}, { hour: 21 }).night).toBe(true)
    expect(studioWeather('auto', { sunset: [100] }, { hour: 19, at: 99 }).night).toBe(false)
  })

  it('shares in-flight weather and refreshes the scene after the cache expires', async () => {
    vi.useFakeTimers()
    try {
      const fetchWeather = vi.fn()
        .mockResolvedValueOnce(Response.json({ temp: 40 }))
        .mockResolvedValueOnce(Response.json({ temp: 48 }))
      vi.stubGlobal('fetch', fetchWeather)
      const one = renderHook(useWeather)
      const two = renderHook(useWeather)
      await act(() => vi.advanceTimersByTimeAsync(0))
      expect(fetchWeather).toHaveBeenCalledTimes(1)
      expect(one.result.current.temp).toBe(40)
      one.unmount()
      await act(() => vi.advanceTimersByTimeAsync(900_000))
      expect(fetchWeather).toHaveBeenCalledTimes(1)
      await act(() => vi.advanceTimersByTimeAsync(2_700_000))
      expect(two.result.current.temp).toBe(48)
      two.unmount()
      await act(() => vi.advanceTimersByTimeAsync(3_600_000))
      expect(fetchWeather).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the original expiry when navigating with cached weather', async () => {
    vi.useFakeTimers()
    try {
      localStorage.setItem('weather_cache', JSON.stringify({ data: { temp: 48 }, timestamp: Date.now() - 3_540_000 }))
      const fetchWeather = vi.fn(async () => Response.json({ temp: 54 }))
      vi.stubGlobal('fetch', fetchWeather)
      const scene = renderHook(useWeather)
      expect(scene.result.current.temp).toBe(48)
      expect(fetchWeather).not.toHaveBeenCalled()
      await act(() => vi.advanceTimersByTimeAsync(60_000))
      expect(scene.result.current.temp).toBe(54)
      expect(fetchWeather).toHaveBeenCalledTimes(1)
      scene.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('waits for a visible tab and only fetches overdue weather on return', async () => {
    vi.useFakeTimers()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    try {
      const fetchWeather = vi.fn(async () => Response.json({ temp: 53 }))
      vi.stubGlobal('fetch', fetchWeather)
      const scene = renderHook(useWeather)
      const visibility = async value => {
        hidden.mockReturnValue(value)
        await act(async () => {
          document.dispatchEvent(new Event('visibilitychange'))
          await vi.advanceTimersByTimeAsync(0)
        })
      }
      expect(fetchWeather).not.toHaveBeenCalled()
      await visibility(false)
      await visibility(true)
      await visibility(false)
      expect(fetchWeather).toHaveBeenCalledTimes(1)
      await visibility(true)
      await act(() => vi.advanceTimersByTimeAsync(7_200_000))
      expect(fetchWeather).toHaveBeenCalledTimes(1)
      await visibility(false)
      expect(fetchWeather).toHaveBeenCalledTimes(2)
      scene.unmount()
    } finally {
      hidden.mockRestore()
      vi.useRealTimers()
    }
  })
})
