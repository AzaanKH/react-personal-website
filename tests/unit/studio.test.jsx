import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { OBJECTS, SECRETS, WALLS } from '../../src/data/room'
import { resetRoomSecrets } from '../../src/lib/roomSecrets'
import { frame, objectPositions, overviewZoom, views } from '../../src/studio/framing'
import { studios } from '../../src/studio/studioDecor'

describe('personal studio', () => {
  it('keeps the room in frame through a full rotation and fills the front view', () => {
    expect(overviewZoom(0, .22)).toBeGreaterThan(views.home.zoom * 1.2)
    expect(overviewZoom(views.home.angle, views.home.pitch)).toBeCloseTo(views.home.zoom, 1)
    for (let step = 0; step < 24; step++) {
      const angle = step * Math.PI / 12
      for (const pitch of [.22, views.home.pitch, .85]) {
        const zoom = overviewZoom(angle, pitch)
        for (const x of [-4.275, 4.275]) {
          for (const z of [-3.335, 3.335]) {
            const across = x * Math.cos(angle) - z * Math.sin(angle)
            const depth = x * Math.sin(angle) + z * Math.cos(angle)
            expect(Math.abs(across * zoom)).toBeLessThan(frame.width / 2)
            for (const y of [-.47, 5.285]) {
              const up = (y - views.home.y) * Math.cos(pitch) - depth * Math.sin(pitch)
              expect(Math.abs(up * zoom)).toBeLessThan(frame.height / 2)
            }
          }
        }
      }
    }
  })

  it('frames every wall and object, including the two copies of the current book', () => {
    const points = objectPositions()
    for (const wall of WALLS) expect(views[wall.id]).toBeDefined()
    for (const { id } of [...WALLS, ...OBJECTS]) {
      expect(points[id]).toHaveLength(3)
      expect(points[id].every(Number.isFinite)).toBe(true)
    }
    expect(points.reading).not.toEqual(points.ddia)
  })

  it.each(Object.keys(studios))('has a still fallback for %s', season => {
    expect(existsSync(resolve(import.meta.dirname, `../../public/room/studio/${season}.webp`))).toBe(true)
  })

  it('follows the weather without showing any seasonal controls on a normal visit', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ temp: 79, condition: 'Rain' })))
    render(<App />)
    const room = document.querySelector('.seasonal-studio')
    await waitFor(() => expect(room).toHaveAttribute('data-sky', 'rain'))
    expect(document.querySelector('.model-poster')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Studio season' })).toBeNull()
  })

  it('uses cached decor immediately on the still view without WebGL', () => {
    vi.stubGlobal('fetch', vi.fn())
    localStorage.setItem('weather_cache', JSON.stringify({ timestamp: Date.now(), data: { temp: 80 } }))
    render(<App />)
    expect(document.querySelector('.model-poster')).toHaveAttribute('src', '/room/studio/summer.webp')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('keeps the seasonal still and links if a WebGL context cannot be created', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ temp: 79 })))
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    try {
      render(<App />)
      await waitFor(() => expect(document.querySelector('.model-poster')).toHaveAttribute('src', '/room/studio/summer.webp'))
      expect(document.querySelector('.model-view')).not.toHaveAttribute('data-loading')
      expect(screen.getByRole('link', { name: 'Shelf' })).toHaveAttribute('href', '/room#view-shelf')
    } finally {
      context.mockRestore()
    }
  })

  it('shows the calendar room immediately and keeps it when late weather disagrees', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-04-04T08:30:00Z')) // 1:30 AM in Seattle
    const weather = Promise.withResolvers()
    vi.stubGlobal('fetch', vi.fn(() => weather.promise))
    try {
      const { container, unmount } = render(<App />)
      const studio = container.querySelector('.seasonal-studio')
      const canvas = studio.querySelector('canvas')
      expect(studio.querySelector('.model-view')).not.toHaveAttribute('data-loading')
      const poster = studio.querySelector('.model-poster')
      expect(poster).toHaveAttribute('src', '/room/studio/spring.webp')
      expect(poster).toHaveAttribute('data-dim', 'true')

      await act(async () => weather.resolve(Response.json({ condition: 'Snow', temp: 30 })))
      expect(studio).toHaveAttribute('data-sky', 'snow')
      expect(studio).toHaveAttribute('data-season', 'spring')
      expect(studio.querySelector('canvas')).toBe(canvas)
      expect(studio.querySelector('.model-poster')).toBe(poster)
      expect(poster).toHaveAttribute('src', '/room/studio/spring.webp')
      unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('counts the room’s secrets beside its controls on Home, linking to the Room', async () => {
    localStorage.setItem('room_secrets_v1', JSON.stringify([SECRETS[0].id, SECRETS[1].id]))
    resetRoomSecrets()
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    const user = userEvent.setup()
    render(<App />)
    const counter = screen.getByRole('link', { name: `Secrets 2/${SECRETS.length}` })
    expect(counter.closest('.model-toolbar')).not.toBeNull()
    expect(counter).toHaveAttribute('href', '/room')
    await user.click(counter)
    await screen.findByRole('navigation', { name: 'Walls' })
    expect(window.location.pathname).toBe('/room')
    resetRoomSecrets()
  })

  it('allows local season previews to follow navigation without WebGL', async () => {
    window.history.replaceState(null, '', '/?seasons=1')
    localStorage.setItem('weather_cache', JSON.stringify({ timestamp: Date.now(), data: { temp: 79, condition: 'Rain' } }))
    const user = userEvent.setup()
    render(<App />)
    const selector = screen.getByRole('combobox', { name: 'Studio season' })
    expect(selector).toHaveValue('auto')
    expect(await screen.findByText('Auto · Summer')).toBeInTheDocument()
    expect(document.querySelector('.seasonal-studio')).toHaveAttribute('data-sky', 'rain')
    await user.selectOptions(selector, 'spring')
    expect(document.querySelector('.model-poster')).toHaveAttribute('src', '/room/studio/spring.webp')
    const room = screen.getByRole('link', { name: 'Explore room' })
    expect(room).toHaveAttribute('href', '/room')
    await user.click(room)
    await screen.findByRole('navigation', { name: 'Walls' })
    expect(screen.getByRole('combobox', { name: 'Studio season' })).toHaveValue('spring')
    expect(window.location.pathname).toBe('/room')
    expect(window.location.search).toBe('')
  })
})
