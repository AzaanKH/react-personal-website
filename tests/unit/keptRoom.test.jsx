import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Diorama from '../../src/studio/Diorama'

const { mountRoom, engines } = vi.hoisted(() => {
  const engines = []
  const mountRoom = vi.fn(() => {
    const engine = {
      light() {}, focus() {}, project() {},
      attach: vi.fn(), detach: vi.fn(), reset: vi.fn(), dispose: vi.fn(),
      lost: vi.fn(() => false),
    }
    engines.push(engine)
    return engine
  })
  return { mountRoom, engines }
})
vi.mock('../../src/studio/camera', () => ({ mountRoom }))

describe('the 3D room between pages', () => {
  let context
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    vi.stubGlobal('WebGL2RenderingContext', class {})
    context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    mountRoom.mockClear()
    engines.length = 0
  })
  afterEach(() => context.mockRestore())

  it('shows the room built on an earlier page at once, with no loading lamp', async () => {
    const first = render(<Diorama />)
    await screen.findByRole('button', { name: 'Desk view' })
    const canvas = first.container.querySelector('canvas')
    first.unmount()
    expect(engines[0].detach).toHaveBeenCalled()
    expect(engines[0].dispose).not.toHaveBeenCalled()
    expect(canvas.isConnected).toBe(false)

    const { container } = render(<Diorama />)
    expect(container.querySelector('canvas')).toBe(canvas)
    expect(canvas).toHaveClass('loaded')
    expect(container.querySelector('.room-loading')).toBeNull()
    expect(container.querySelector('.model-view')).not.toHaveAttribute('data-loading')
    expect(screen.getByRole('button', { name: 'Desk view' })).toBeVisible()
    expect(engines[0].reset).toHaveBeenCalled()
    expect(engines[0].attach).toHaveBeenCalled()
    expect(mountRoom).toHaveBeenCalledTimes(1)
  })

  it('builds a new room when the kept one lost its WebGL context', async () => {
    const first = render(<Diorama />)
    await screen.findByRole('button', { name: 'Desk view' })
    first.unmount()
    engines[0].lost.mockReturnValue(true)

    const { container } = render(<Diorama />)
    expect(container.querySelector('.room-loading')).not.toBeNull()
    expect(engines[0].dispose).toHaveBeenCalled()
    await vi.waitFor(() => expect(mountRoom).toHaveBeenCalledTimes(2))
    expect(container.querySelector('canvas')).toHaveClass('loaded')
  })
})
