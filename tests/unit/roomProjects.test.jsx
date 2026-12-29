import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { openFacts, projects } from '../../src/data/projects'

const engine = vi.hoisted(() => ({ light() {}, dispose() {}, focus: vi.fn(), point: vi.fn(), demo: vi.fn() }))
vi.mock('../../src/studio/camera', () => ({ mountRoom: () => engine }))

const phoneLayout = () => {
  const match = window.matchMedia
  window.matchMedia = query => ({ ...match(query), matches: query.includes('max-width: 760px') })
}

describe('projects in the room', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    window.history.replaceState(null, '', '/')
    Element.prototype.scrollIntoView = vi.fn()
  })

  it('keeps every case study reachable without WebGL and puts both football tools by the TV', () => {
    render(<App />)
    const links = label => within(screen.getByRole(label === 'Projects' ? 'region' : 'navigation', { name: label }))
      .getAllByRole('link').map(a => a.getAttribute('href'))
    expect(links('Projects')).toEqual(projects.map(project => '/projects/' + project.slug))
    fireEvent.click(screen.getByRole('button', { name: 'TV & games' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fantasy football' }))
    expect(links('Fantasy football projects')).toEqual(['/projects/draft-assistant', '/projects/start-sit'])
  })

  it('returns from About and Projects to the original Window, including after reading a case study', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Seattle' }))
    const photo = screen.getByRole('button', { name: /view from Kerry Park/i })
    await user.click(photo)
    const label = photo.getAttribute('aria-label')
    await user.click(within(screen.getByRole('region', { name: 'Seattle from Kerry Park' })).getByRole('link', { name: 'About me' }))
    const back = () => screen.getByRole('link', { name: 'Back to room' })
    expect(back()).toHaveAttribute('href', '/#view-window')
    await user.click(await screen.findByRole('link', { name: /View projects/i }))
    const index = await screen.findByRole('navigation', { name: 'Project index' })
    await user.click(within(index).getByRole('link', { name: /NotchRouter/ }))
    await user.click(await screen.findByRole('link', { name: 'All projects' }))
    await screen.findByRole('navigation', { name: 'Project index' })
    expect(back()).toHaveAttribute('href', '/#view-window')
    await user.click(back())
    expect(await screen.findByRole('region', { name: 'Seattle from Kerry Park' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#view-window')
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Seattle from Kerry Park' })).toHaveFocus())
    expect(screen.queryByRole('link', { name: 'Back to room' })).toBeNull()
  })

  it('returns to the open project on phones, then to the room', async () => {
    phoneLayout()
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    try {
      const user = userEvent.setup()
      render(<App />)
      await user.click(screen.getByRole('link', { name: /NotchRouter/ }))
      await user.click(await screen.findByRole('link', { name: 'How I built it' }))
      await screen.findByRole('heading', { level: 1, name: 'NotchRouter' })
      await user.click(screen.getByRole('link', { name: 'Back to room' }))
      expect(await screen.findByRole('heading', { level: 2, name: 'NotchRouter' })).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Room' }))
      await waitFor(() => expect(screen.getByRole('link', { name: /NotchRouter/ })).toHaveFocus())
      expect(window.location.hash).toBe('')
    } finally {
      context.mockRestore()
    }
  })

  it('connects the book about distributed systems to the Paxos case study', async () => {
    window.history.replaceState(null, '', '/#ddia')
    render(<App />)
    const link = within(screen.getByRole('dialog')).getByRole('link', { name: 'My Paxos project' })
    expect(link).toHaveAttribute('href', '/projects/paxos')
    await userEvent.setup().click(link)
    expect(await screen.findByRole('heading', { level: 1, name: 'Paxos Replicated State Machine' })).toBeInTheDocument()
  })

  it('gives every project that opens in the room its own words, with numbers from its case study', () => {
    for (const project of projects) {
      const { subtitle, summary, stat, measure, demo } = openFacts(project)
      for (const words of [subtitle, summary, stat, measure, demo]) expect(words).toBeTruthy()
      const facts = JSON.stringify([project.caseStudy, project.highlight, project.screenshot, project.architecture])
      const numbers = `${stat} ${measure} ${demo}`.match(/\d[\d.,]*\d|\d/g) ?? []
      for (const number of numbers) expect(facts).toContain(number)
    }
  })

  it('links an open project to the next one’s case study without WebGL', async () => {
    window.history.replaceState(null, '', '/#notchrouter')
    render(<App />)
    expect(await screen.findByRole('link', { name: 'Start/Sit' })).toHaveAttribute('href', '/projects/start-sit')
  })

  describe('in 3D', () => {
    let context
    beforeEach(() => {
      vi.stubGlobal('WebGL2RenderingContext', class {})
      context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
      for (const mock of [engine.focus, engine.point, engine.demo]) mock.mockReset()
    })
    afterEach(() => context.mockRestore())
    const row = name => within(screen.getByRole('navigation', { name: 'Project details' })).getByRole('button', { name })
    const title = name => screen.findByRole('heading', { level: 2, name })

    const home = async () => {
      const user = userEvent.setup()
      render(<App />)
      await waitFor(() => expect(engine.focus).toHaveBeenCalled())
      return user
    }
    const link = name => within(screen.getByRole('region', { name: 'Projects' })).getByRole('link', { name })
    const label = slug => document.querySelector(`.wall-label[data-wall=screen-${slug}]`)

    it('shows which screen a row is, from the list or from the room, without moving the camera', async () => {
      const user = await home()
      engine.focus.mockClear()
      await user.hover(link(/Paxos/))
      expect(engine.point).toHaveBeenLastCalledWith('paxos')
      expect(label('paxos')).toHaveAttribute('data-state', 'open')
      expect(document.querySelector('.wall-label[data-wall=desk]')).toHaveAttribute('data-state', 'off')
      await user.hover(label('start-sit'))
      expect(engine.point).toHaveBeenLastCalledWith('start-sit')
      expect(link(/Start\/Sit/)).toHaveAttribute('data-lit')
      expect(link(/Paxos/)).not.toHaveAttribute('data-lit')
      await user.unhover(label('start-sit'))
      expect(engine.point).toHaveBeenLastCalledWith(null)
      expect(engine.focus).not.toHaveBeenCalled()
    })

    it('opens a project from the overview, and Back returns to its row there', async () => {
      const user = await home()
      const before = window.history.length
      await user.click(link(/Paxos/))
      await waitFor(async () => expect(await title('Paxos Replicated State Machine')).toHaveFocus())
      expect(engine.focus).toHaveBeenLastCalledWith('screen-paxos', false, false)
      expect(window.location.hash).toBe('#paxos')
      expect(window.history.length).toBe(before + 1)
      act(() => window.history.back())
      await waitFor(() => expect(link(/Paxos/)).toHaveFocus())
      expect(engine.focus).toHaveBeenLastCalledWith('home', false, false)
      expect(window.location.hash).toBe('')
    })

    it('flies to a project and plays it, moves on to the next, and closes back to its row', async () => {
      window.history.pushState(null, '', '/#projects') // drops what the test before went back from
      const user = await home()
      const before = window.history.length
      await user.click(row(/Fantasy Draft Assistant/))
      await waitFor(async () => expect(await title('Fantasy Draft Assistant')).toHaveFocus())
      expect(window.location.hash).toBe('#draft-assistant')
      expect(engine.focus).toHaveBeenLastCalledWith('screen-draft-assistant', false, false)
      expect(engine.demo).toHaveBeenLastCalledWith(projects[0], true)
      expect(screen.getByRole('link', { name: 'How I built it' })).toHaveAttribute('href', '/projects/draft-assistant')

      await user.click(screen.getByRole('button', { name: 'NotchRouter' }))
      await title('NotchRouter')
      expect(engine.focus).toHaveBeenLastCalledWith('screen-notchrouter', false, false)
      expect(screen.getByLabelText(/NotchRouter’s panel opening/)).toHaveAttribute('controls')
      expect(window.history.length).toBe(before + 1)
      engine.demo.mockClear()
      await user.click(screen.getByRole('button', { name: 'Replay' }))
      expect(engine.demo).toHaveBeenLastCalledWith(projects[1], true)

      await user.keyboard('{Escape}')
      await waitFor(() => expect(row(/NotchRouter/)).toHaveFocus())
      expect(window.location.hash).toBe('#projects')
      expect(engine.focus).toHaveBeenLastCalledWith('desk', false, false)
      expect(engine.demo).toHaveBeenLastCalledWith()
    })

    it('opens a linked project on its last frame, and closes it to the projects’ list', async () => {
      window.history.replaceState(null, '', '/#notchrouter')
      const user = await home()
      await title('NotchRouter')
      expect(engine.demo).toHaveBeenLastCalledWith(projects[1], false)
      await user.click(screen.getByRole('button', { name: 'Back to projects' }))
      await waitFor(() => expect(row(/NotchRouter/)).toHaveFocus())
      expect(window.location.hash).toBe('#projects')
    })

    it('says when a demo’s pictures didn’t load, and tries again', async () => {
      engine.demo.mockResolvedValue(false)
      window.history.replaceState(null, '', '/#draft-assistant')
      const user = userEvent.setup()
      render(<App />)
      const retry = await screen.findByRole('button', { name: /didn’t load/ })
      engine.demo.mockResolvedValue(true)
      await user.click(retry)
      expect(await screen.findByRole('button', { name: 'Replay' })).toBeInTheDocument()
      expect(engine.demo).toHaveBeenLastCalledWith(projects[0], true)
    })

    it('opens a football tool from the TV, and returns there', async () => {
      window.history.replaceState(null, '', '/#football')
      const user = await home()
      await user.click(screen.getByRole('button', { name: /^Start\/Sit Predictor/ }))
      await title('Start/Sit Predictor')
      expect(engine.focus).toHaveBeenLastCalledWith('screen-start-sit', false, false)
      await user.click(screen.getByRole('button', { name: 'Back to projects' }))
      await waitFor(() => expect(window.location.hash).toBe('#football'))
      const list = await screen.findByRole('navigation', { name: 'Fantasy football projects' })

      // The next project isn't in the TV's list, so closing it goes to the one opened from there.
      await user.click(within(list).getByRole('button', { name: /^Start\/Sit Predictor/ }))
      await user.click(await screen.findByRole('button', { name: 'DevEnv MCP' }))
      await user.click(screen.getByRole('button', { name: 'Back to projects' }))
      await waitFor(() => expect(screen.getByRole('button', { name: /^Start\/Sit Predictor/ })).toHaveFocus())
    })
  })
})
