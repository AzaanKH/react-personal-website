import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { objectsOnWall } from '../../src/data/room'
import { RoomOverview } from '../../src/studio/Diorama'

const { focus, turn } = vi.hoisted(() => ({ focus: vi.fn(), turn: vi.fn() }))
vi.mock('../../src/studio/camera', () => ({
  mountRoom: () => ({ light() {}, focus, turn, dispose() {}, project() {} }),
}))

describe('room collections', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    window.history.replaceState(null, '', '/')
  })

  it('opens all seven consoles and waits for a choice, including on the still view', async () => {
    window.history.replaceState(null, '', '/#view-screen')
    const onOpen = vi.fn()
    render(<RoomOverview onOpen={onOpen} />)
    const consoles = within(screen.getByRole('group', { name: 'Consoles' }))
    expect(consoles.getAllByRole('button')).toHaveLength(7)
    expect(onOpen).not.toHaveBeenCalled()
    for (const item of objectsOnWall('screen')) {
      fireEvent.click(consoles.getByRole('button', { name: item.title }))
      expect(onOpen).toHaveBeenLastCalledWith(item.id)
    }
    const overview = screen.getByRole('button', { name: 'Room overview' })
    expect(overview).toHaveTextContent('Room overview')
    expect(overview).not.toHaveAttribute('aria-pressed')
    await userEvent.setup().click(overview)
    expect(window.location.hash).toBe('')
    fireEvent.click(document.querySelector('[data-wall=shelf]'))
    expect(screen.getByRole('group', { name: 'Books' })).toBeInTheDocument()
  })

  it('turns the notebook from About to the blog, and a link opens it there', () => {
    window.history.replaceState(null, '', '/#blog')
    const { unmount } = render(<RoomOverview />)
    expect(screen.getByRole('link', { name: 'All posts' })).toHaveAttribute('href', '/blog')
    unmount()
    window.history.replaceState(null, '', '/')
    render(<RoomOverview />)
    fireEvent.click(screen.getByRole('button', { name: 'About & blog' }))
    expect(window.location.hash).toBe('#view-notebook')
    expect(screen.getByRole('link', { name: 'More about me' })).toHaveAttribute('href', '/about')
    fireEvent.click(screen.getByRole('button', { name: 'Blog' }))
    expect(window.location.hash).toBe('#blog')
    expect(screen.queryByRole('link', { name: 'More about me' })).toBeNull()
    expect(screen.getByRole('link', { name: /How my portfolio became a room/ })).toHaveAttribute('href', '/blog/how-my-portfolio-became-a-room')
  })

  it('offers every shelf object from the image labels or the shelf filters', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    const onOpen = vi.fn()
    try {
      const { container } = render(<RoomOverview onOpen={onOpen} />)
      const image = container.querySelector('.model-view')
      await screen.findByRole('button', { name: 'Enter room' })
      fireEvent.click(image.querySelector('[data-wall=shelf]'))
      const filters = within(screen.getByRole('group', { name: 'Browse the shelf' }))
      const seen = []
      for (const name of ['Books', 'Favorites', 'Keepsakes']) {
        const target = name === 'Keepsakes'
          ? filters.getByRole('button', { name })
          : image.querySelector(`[data-wall="${name.toLowerCase()}"]`)
        expect(target).toHaveTextContent(name)
        if (image.contains(target)) {
          expect(target).toHaveAttribute('tabindex', '-1')
          expect(target).toHaveAttribute('aria-hidden', 'true')
        }
        fireEvent.click(target)
        expect(filters.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true')
        const group = within(screen.getByRole('group', { name }))
        for (const button of group.getAllByRole('button')) {
          fireEvent.click(button)
          expect(onOpen).toHaveBeenLastCalledWith(button.dataset.inspect)
          seen.push(button.dataset.inspect)
        }
      }
      expect(seen.sort()).toEqual(objectsOnWall('shelf').map(item => item.id).sort())
    } finally {
      context.mockRestore()
    }
  })

  it('returns from inside the room to the overview and the area that opened it', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    try {
      render(<RoomOverview />)
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'Enter room' }))
      await user.click(screen.getByRole('button', { name: 'The shelf' }))
      await user.click(screen.getByRole('button', { name: 'Room overview' }))
      expect(focus).toHaveBeenLastCalledWith('home', false, false)
      expect(screen.getByRole('button', { name: 'Enter room' })).toBeInTheDocument()
      await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Shelf' })).toHaveFocus())
    } finally {
      context.mockRestore()
    }
  })

  it('enters, visits each station and exits with Escape on the same canvas', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    try {
      const { container } = render(<RoomOverview />)
      const canvas = container.querySelector('canvas')
      fireEvent.click(await screen.findByRole('button', { name: 'Enter room' }))
      expect(focus).toHaveBeenLastCalledWith('home', true, false)
      expect(fireEvent.keyDown(canvas, { key: 'ArrowLeft' })).toBe(false)
      expect(turn).toHaveBeenLastCalledWith(-1)
      const shelfButton = container.querySelector('[data-view="shelf"]')
      expect(fireEvent.keyDown(shelfButton, { key: 'ArrowRight' })).toBe(true)
      expect(turn).toHaveBeenCalledTimes(1)
      for (const id of ['desk', 'screen', 'window', 'shelf']) {
        fireEvent.click(container.querySelector(`[data-view="${id}"]`))
        expect(focus).toHaveBeenLastCalledWith(id, true, false)
      }
      expect(container.querySelector('canvas')).toBe(canvas)
      fireEvent.keyDown(canvas, { key: 'Escape' })
      expect(focus).toHaveBeenLastCalledWith('home', false, false)
      expect(container.querySelector('canvas')).toBe(canvas)
      expect(screen.getByRole('button', { name: 'Enter room' })).toBeInTheDocument()
    } finally {
      context.mockRestore()
    }
  })

  it('uses one caption and links pointer previews to the matching shelf row in both directions', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    window.history.replaceState(null, '', '/#view-shelf')
    try {
      const { container } = render(<RoomOverview />)
      await screen.findByRole('button', { name: 'Enter room' })
      const pin = container.querySelector('[data-wall=dark-knight-rises]')
      fireEvent.pointerOver(pin, { pointerType: 'mouse' })
      expect(pin).not.toHaveAttribute('title')
      expect(container.querySelector('.shelf-caption')).toHaveTextContent('The Dark Knight Rises')
      // Passing over an object must not silently switch the visitor's collection.
      expect(screen.getByRole('button', { name: 'Books' })).toHaveAttribute('aria-pressed', 'true')
      fireEvent.pointerOut(pin, { pointerType: 'mouse' })
      fireEvent.click(screen.getByRole('button', { name: 'Favorites' }))
      fireEvent.pointerOver(pin, { pointerType: 'mouse' })
      expect(container.querySelector('[data-inspect=dark-knight-rises]')).toHaveAttribute('data-highlight')
      fireEvent.pointerOut(pin, { pointerType: 'mouse' })
      fireEvent.focus(container.querySelector('[data-inspect=batman-begins]'))
      expect(container.querySelector('[data-wall=batman-begins]')).toHaveAttribute('data-highlight')
    } finally {
      context.mockRestore()
    }
  })
})
