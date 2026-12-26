import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HomeRoom from '../../src/studio/HomeRoom'
import { StudioContext } from '../../src/studio/context'

const { mountRoom, engines } = vi.hoisted(() => {
  const engines = []
  const mountRoom = vi.fn(() => {
    const engine = {
      light() {}, focus() {},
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
    const first = render(<HomeRoom screens={[]} />)
    const canvas = first.container.querySelector('canvas')
    await vi.waitFor(() => expect(canvas).toHaveClass('loaded'))
    first.unmount()
    expect(engines[0].detach).toHaveBeenCalled()
    expect(engines[0].dispose).not.toHaveBeenCalled()
    expect(canvas.isConnected).toBe(false)

    const { container } = render(<HomeRoom screens={[]} />)
    expect(container.querySelector('canvas')).toBe(canvas)
    expect(canvas).toHaveClass('loaded')
    expect(container.querySelector('.room-loading')).toBeNull()
    expect(container.querySelector('.model-view')).not.toHaveAttribute('data-loading')
    expect(engines[0].reset).toHaveBeenCalled()
    expect(engines[0].attach).toHaveBeenCalled()
    expect(mountRoom).toHaveBeenCalledTimes(1)
  })

  // As the Room's two layouts do when the window crosses the phone breakpoint.
  const layout = (key, season = 'fall') => (
    <StudioContext value={{ season, look: 'clay' }}><HomeRoom key={key} screens={[]} /></StudioContext>
  )

  it('hands the room on between two layouts of one page, back and forth', async () => {
    const { container, rerender } = render(layout('desktop'))
    const canvas = container.querySelector('canvas')
    await vi.waitFor(() => expect(canvas).toHaveClass('loaded'))
    for (const key of ['phone', 'desktop', 'phone']) {
      rerender(layout(key))
      expect(container.querySelector('canvas')).toBe(canvas)
      expect(canvas).toHaveClass('loaded')
      expect(container.querySelector('.room-loading')).toBeNull()
    }
    expect(mountRoom).toHaveBeenCalledTimes(1)
    expect(engines[0].dispose).not.toHaveBeenCalled()
  })

  it('builds one room when the layout changes before the first is ready', async () => {
    // The build waits for a paint. Hold it back until the layout has changed.
    const paint = window.requestAnimationFrame
    const held = []
    vi.stubGlobal('requestAnimationFrame', callback => held.push(callback))
    const { container, rerender } = render(layout('desktop'))
    // Two imports of a mocked module at once can get the real one.
    await vi.dynamicImportSettled()
    expect(mountRoom).not.toHaveBeenCalled()
    rerender(layout('phone'))
    expect(container.querySelector('.room-loading')).not.toBeNull()
    await vi.dynamicImportSettled()
    vi.stubGlobal('requestAnimationFrame', paint)
    for (const callback of held) callback(performance.now())
    await vi.waitFor(() => expect(container.querySelector('canvas')).toHaveClass('loaded'))
    expect(mountRoom).toHaveBeenCalledTimes(1)
  })

  it('builds a new room when the season changed with the layout', async () => {
    const { container, rerender } = render(layout('desktop'))
    await vi.waitFor(() => expect(container.querySelector('canvas')).toHaveClass('loaded'))
    rerender(layout('phone', 'winter'))
    expect(engines[0].dispose).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(mountRoom).toHaveBeenCalledTimes(2))
    expect(mountRoom.mock.lastCall[1]).toBe('winter')
  })

  it('builds a new room when the kept one lost its WebGL context', async () => {
    const first = render(<HomeRoom screens={[]} />)
    await vi.waitFor(() => expect(first.container.querySelector('canvas')).toHaveClass('loaded'))
    first.unmount()
    engines[0].lost.mockReturnValue(true)

    const { container } = render(<HomeRoom screens={[]} />)
    expect(container.querySelector('.room-loading')).not.toBeNull()
    expect(engines[0].dispose).toHaveBeenCalled()
    await vi.waitFor(() => expect(mountRoom).toHaveBeenCalledTimes(2))
    expect(container.querySelector('canvas')).toHaveClass('loaded')
  })
})
