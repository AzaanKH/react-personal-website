import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { projects } from '../../src/data/projects'

const engine = vi.hoisted(() => ({
  light() {}, attach() {}, detach() {}, reset() {}, dispose() {}, end() {},
  focus: vi.fn(), mac: vi.fn(), draft: vi.fn(), play: vi.fn(),
}))
vi.mock('../../src/studio/camera', () => ({ mountRoom: () => engine }))

const featured = projects.filter((project) => project.featured)
const cards = () => screen.getByRole('list', { name: 'Featured projects' })
const card = (name) => within(cards()).getByRole('link', { name })
const heading = (name) => screen.findByRole('heading', { level: 2, name })

describe('the featured projects on Home', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
  })

  it('leads with the Draft Assistant, and links each card to its case study', () => {
    render(<App />)
    expect(featured.map(({ slug }) => slug)).toEqual(['draft-assistant', 'notchrouter'])
    const links = within(cards()).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(featured.map(({ slug }) => `/projects/${slug}`))
    featured.forEach(({ featured }, i) => {
      expect(links[i]).toHaveTextContent(featured.name)
      expect(links[i]).toHaveTextContent(featured.stat)
      expect(links[i]).toHaveTextContent(featured.short)
    })
    expect(screen.getByRole('link', { name: 'View projects' })).toHaveAttribute('href', '/projects')
  })

  it('quotes numbers that are in the case study', () => {
    for (const project of featured) {
      const study = project.caseStudy.map(({ text }) => text).join(' ')
      // "→ 0" is said in words there: the same test kept all 9,000.
      const numbers = `${project.featured.stat} ${project.featured.measure ?? ''}`.match(/\d[\d,–%]*\d%?/g)
      for (const number of numbers) expect(study).toContain(number)
    }
  })

  it('goes straight to the case study without WebGL', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(card(/NotchRouter/))
    expect(await screen.findByRole('heading', { level: 1, name: 'NotchRouter' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/projects/notchrouter')
  })

  describe('in the 3D room', () => {
    let context
    beforeEach(async () => {
      vi.stubGlobal('WebGL2RenderingContext', class {})
      context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
      for (const mock of [engine.focus, engine.mac, engine.play]) mock.mockClear()
    })
    afterEach(() => context.mockRestore())

    async function open() {
      const user = userEvent.setup()
      const view = render(<App />)
      await waitFor(() => expect(view.container.querySelector('canvas')).toHaveClass('loaded'))
      return user
    }

    it('opens a project in the room, and Escape goes back to its card', async () => {
      const user = await open()
      const entries = window.history.length
      await user.click(card(/NotchRouter/))
      expect(await heading(/Mac’s notch/)).toHaveFocus()
      expect(window.location.pathname).toBe('/')
      expect(window.history.length).toBe(entries + 1)
      expect(engine.focus).toHaveBeenLastCalledWith('laptop', false, false)
      expect(engine.mac).toHaveBeenLastCalledWith('open', false)
      expect(cards()).toHaveAttribute('inert')
      expect(screen.getByRole('link', { name: /Read case study/ })).toHaveAttribute('href', '/projects/notchrouter')

      const back = vi.spyOn(window.history, 'back')
      // A second press while the first is on its way would leave the page.
      fireEvent.keyDown(window, { key: 'Escape' })
      fireEvent.keyDown(window, { key: 'Escape' })
      expect(back).toHaveBeenCalledTimes(1)
      await waitFor(() => expect(card(/NotchRouter/)).toHaveFocus())
      expect(engine.focus).toHaveBeenLastCalledWith('home', false, false)
      expect(engine.mac).toHaveBeenLastCalledWith('idle', false)
      expect(screen.queryByRole('button', { name: 'Back to room' })).toBeNull()
    })

    it('moves between the two in one history entry, and the Home link leaves them', async () => {
      const user = await open()
      await user.click(card(/NotchRouter/))
      const entries = window.history.length
      await user.click(await screen.findByRole('button', { name: /Draft Assistant/ }))
      expect(await heading('Fantasy Draft Assistant')).toHaveFocus()
      expect(window.history.length).toBe(entries)
      expect(engine.focus).toHaveBeenLastCalledWith('monitor', false, false)
      expect(engine.mac).toHaveBeenLastCalledWith('shut', false)

      await user.click(screen.getByRole('link', { name: 'AK Home' }))
      await waitFor(() => expect(card(/Draft Assistant/)).toHaveFocus())
    })

    it('opens each project from its own dot, one label at a time', async () => {
      const user = await open()
      const dot = (wall) => document.querySelector(`.home-ping[data-wall=${wall}]`)
      await user.click(card(/NotchRouter/)) // skips the MacBook's own popup
      await user.click(await screen.findByRole('button', { name: 'Back to room' }))
      await waitFor(() => expect(dot('laptop')).toHaveAttribute('data-state', 'dot'))
      expect(dot('monitor')).toHaveAttribute('data-state', 'dot')

      await user.hover(card(/Draft Assistant/))
      expect(dot('monitor')).toHaveAttribute('data-state', 'open')
      expect(dot('laptop')).toHaveAttribute('data-state', 'dot')
      await user.hover(dot('laptop'))
      expect(dot('laptop')).toHaveAttribute('data-state', 'open')
      expect(dot('monitor')).toHaveAttribute('data-state', 'dot')

      await user.click(dot('monitor'))
      expect(await heading('Fantasy Draft Assistant')).toBeInTheDocument()
      expect(engine.focus).toHaveBeenLastCalledWith('monitor', false, false)
      for (const wall of ['monitor', 'laptop']) expect(dot(wall)).toHaveAttribute('data-state', 'off')
    })

    it('follows a swipe back without animating it again', async () => {
      const user = await open()
      await user.click(card(/NotchRouter/))
      await heading(/Mac’s notch/)
      const list = window.matchMedia('')
      window.matchMedia.mockImplementation((query) => ({ ...list, matches: query.includes('coarse') }))
      act(() => window.history.back())
      await waitFor(() => expect(engine.focus).toHaveBeenLastCalledWith('home', false, true))
      // Gone in the same step, with nothing left fading over Safari's picture of the page.
      expect(screen.queryByRole('heading', { level: 2, name: /Mac’s notch/ })).toBeNull()
      expect(card(/NotchRouter/)).toHaveFocus()

      // The page's own controls still fly.
      await user.click(card(/NotchRouter/))
      expect(engine.focus).toHaveBeenLastCalledWith('laptop', false, false)
      await user.click(await screen.findByRole('button', { name: 'Back to room' }))
      await waitFor(() => expect(engine.focus).toHaveBeenLastCalledWith('home', false, false))
    })

    it('opens the same project again on Back from its case study', async () => {
      const user = await open()
      await user.click(card(/Draft Assistant/))
      await user.click(await screen.findByRole('link', { name: /Read case study/ }))
      await screen.findByRole('heading', { level: 1, name: 'Fantasy Draft Assistant' })
      act(() => window.history.back())
      // The page takes the focus just after it appears.
      const title = await heading('Fantasy Draft Assistant')
      await waitFor(() => expect(title).toHaveFocus())
      await user.click(screen.getByRole('button', { name: 'Back to room' }))
      await waitFor(() => expect(card(/Draft Assistant/)).toHaveFocus())
    })
  })
})
