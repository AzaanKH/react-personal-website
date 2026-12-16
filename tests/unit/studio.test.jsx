import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen, waitFor } from '@testing-library/react'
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
    expect(room).toHaveAttribute('data-season', 'summer')
    expect(screen.queryByRole('combobox', { name: 'Studio season' })).toBeNull()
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
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ temp: 79, condition: 'Rain' })))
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
