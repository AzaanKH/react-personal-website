import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { openFacts, projects } from '../../src/data/projects'

const engine = vi.hoisted(() => ({ light() {}, dispose() {}, focus: vi.fn(), project: vi.fn(), demo: vi.fn() }))
vi.mock('../../src/studio/camera', () => ({ mountRoom: () => engine }))
// jsdom loads no images.
const loadPicture = vi.hoisted(() => vi.fn())
vi.mock('../../src/studio/pictures', () => ({ loadPicture, hasPicture: () => false }))

describe('projects in the room', () => {
  beforeEach(() => {
    loadPicture.mockImplementation(async src => src)
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    window.history.replaceState(null, '', '/room')
    Element.prototype.scrollIntoView = vi.fn()
  })

  it('keeps every case study reachable without WebGL and puts both football tools by the TV', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('link', { name: /The desk/ }))
    const links = label => within(screen.getByRole('navigation', { name: label }))
      .getAllByRole('link').map(a => a.getAttribute('href'))
    expect(links('Project case studies')).toEqual(projects.map(project => '/projects/' + project.slug))
    fireEvent.click(screen.getByRole('button', { name: 'TV and consoles' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fantasy football' }))
    expect(links('Fantasy football projects')).toEqual(['/projects/draft-assistant', '/projects/start-sit'])
  })

  it('returns from About and Projects to the original Window, including after reading a case study', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('link', { name: /Out the window/ }))
    const photo = screen.getByRole('button', { name: /view from Kerry Park/i })
    await user.click(photo)
    const label = photo.getAttribute('aria-label')
    await user.click(screen.getByRole('link', { name: 'About me' }))
    const back = () => screen.getByRole('link', { name: 'Back to room' })
    expect(back()).toHaveAttribute('href', '/room#view-window')
    await user.click(await screen.findByRole('link', { name: /View projects/i }))
    const index = await screen.findByRole('navigation', { name: 'Project index' })
    await user.click(within(index).getByRole('link', { name: /NotchRouter/ }))
    await user.click(await screen.findByRole('link', { name: 'All projects' }))
    await screen.findByRole('navigation', { name: 'Project index' })
    expect(back()).toHaveAttribute('href', '/room#view-window')
    await user.click(back())
    expect(await screen.findByRole('region', { name: 'Out the window' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#view-window')
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Out the window' })).toHaveFocus()
    expect(screen.queryByRole('link', { name: 'Back to room' })).toBeNull()
  })

  it('returns to the Projects tab of the desk on phones', async () => {
    const match = window.matchMedia
    const layout = match('(max-width: 760px)')
    layout.matches = true
    window.matchMedia = query => query.includes('max-width: 760px') ? layout : match(query)
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('link', { name: /Desk.*[Pp]rojects/ }))
    await user.click(screen.getByRole('button', { name: 'Projects' }))
    const links = within(screen.getByRole('navigation', { name: 'Project case studies' }))
    await user.click(links.getByRole('link', { name: /NotchRouter/ }))
    await screen.findByRole('heading', { level: 1, name: 'NotchRouter' })
    await user.click(screen.getByRole('link', { name: 'Back to room' }))
    expect(await screen.findByRole('button', { name: 'Projects', pressed: true })).toBeInTheDocument()
    expect(window.location.hash).toBe('#desk-projects')
    expect(window.history.state.fromRoomMap).toBe(true)
  })

  it('connects the book about distributed systems to the Paxos case study', async () => {
    window.history.replaceState(null, '', '/room#ddia')
    render(<App />)
    const link = within(screen.getByRole('dialog')).getByRole('link', { name: 'My Paxos case study' })
    expect(link).toHaveAttribute('href', '/projects/paxos')
    await userEvent.setup().click(link)
    expect(await screen.findByRole('heading', { level: 1, name: 'Paxos Replicated State Machine' })).toBeInTheDocument()
  })

  it('gives every project that opens in the room its own words, with numbers from its case study', () => {
    for (const project of projects) {
      const { summary, stat, measure, demo } = openFacts(project)
      for (const words of [summary, stat, measure, demo]) expect(words).toBeTruthy()
      const facts = JSON.stringify([project.caseStudy, project.highlight, project.screenshot, project.architecture])
      const numbers = `${project.inRoom.stat ?? ''} ${project.inRoom.demo}`.match(/\d[\d.,]*\d|\d/g) ?? []
      for (const number of numbers) expect(facts).toContain(number)
    }
  })

  it('links an open project to the next one’s case study without WebGL', async () => {
    window.history.replaceState(null, '', '/room#notchrouter')
    render(<App />)
    expect(await screen.findByRole('link', { name: 'Start/Sit' })).toHaveAttribute('href', '/projects/start-sit')
  })

  describe('in 3D', () => {
    let context
    beforeEach(() => {
      vi.stubGlobal('WebGL2RenderingContext', class {})
      context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
      for (const mock of [engine.focus, engine.project, engine.demo]) mock.mockClear()
    })
    afterEach(() => context.mockRestore())
    const row = name => within(screen.getByRole('navigation', { name: 'Project case studies' })).getByRole('button', { name })
    const title = name => screen.findByRole('heading', { level: 2, name })

    it('previews a row on the monitor without moving the camera, and links each to its case study', async () => {
      const user = userEvent.setup()
      render(<App />)
      await screen.findByRole('button', { name: 'Enter room' })
      await user.click(screen.getByRole('link', { name: /The desk/ }))
      expect(engine.project).toHaveBeenLastCalledWith(projects[0])
      engine.focus.mockClear()
      fireEvent.focus(row(/NotchRouter/))
      expect(engine.project).toHaveBeenLastCalledWith(projects[1])
      expect(engine.focus).not.toHaveBeenCalled()
      const links = within(screen.getByRole('navigation', { name: 'Project case studies' })).getAllByRole('link')
      expect(links.map(link => link.getAttribute('href'))).toEqual(projects.map(({ slug }) => '/projects/' + slug))
      await user.click(screen.getByRole('button', { name: 'Room overview' }))
      expect(engine.project).toHaveBeenLastCalledWith(undefined)
    })

    it('flies to a project and plays it, moves on to the next, and closes back to its row', async () => {
      const user = userEvent.setup()
      window.history.replaceState(null, '', '/room#view-desk')
      render(<App />)
      await screen.findByRole('button', { name: 'Enter room' })
      const before = window.history.length
      await user.click(row(/Fantasy Draft Assistant/))
      await waitFor(async () => expect(await title('Fantasy Draft Assistant')).toHaveFocus())
      expect(window.location.hash).toBe('#draft-assistant')
      expect(engine.focus).toHaveBeenLastCalledWith('monitor', false, false)
      await waitFor(() => expect(engine.demo).toHaveBeenLastCalledWith(projects[0], true, ...projects[0].featured.screens))
      expect(screen.getByRole('link', { name: 'Read case study' })).toHaveAttribute('href', '/projects/draft-assistant')

      await user.click(screen.getByRole('button', { name: 'NotchRouter' }))
      await title('NotchRouter')
      expect(engine.focus).toHaveBeenLastCalledWith('macbook', false, false)
      expect(screen.getByLabelText(/NotchRouter’s panel opening/)).toHaveAttribute('controls')
      expect(window.history.length).toBe(before + 1)
      engine.demo.mockClear()
      await user.click(screen.getByRole('button', { name: 'Replay' }))
      await waitFor(() => expect(engine.demo).toHaveBeenLastCalledWith(projects[1], true))

      await user.keyboard('{Escape}')
      await waitFor(() => expect(row(/NotchRouter/)).toHaveFocus())
      expect(window.location.hash).toBe('#view-desk')
      expect(engine.focus).toHaveBeenLastCalledWith('desk', false, false)
      expect(engine.demo).toHaveBeenLastCalledWith()
    })

    it('opens a linked project on its last frame, and closes it to the desk’s list', async () => {
      const user = userEvent.setup()
      window.history.replaceState(null, '', '/room#notchrouter')
      render(<App />)
      await title('NotchRouter')
      await waitFor(() => expect(engine.demo).toHaveBeenLastCalledWith(projects[1], false))
      await user.click(screen.getByRole('button', { name: 'Back to projects' }))
      await waitFor(() => expect(row(/NotchRouter/)).toHaveFocus())
      expect(window.location.hash).toBe('#desk-projects')
    })

    it('forgets a replay whose pictures arrive after another project has opened', async () => {
      const user = userEvent.setup()
      window.history.replaceState(null, '', '/room#draft-assistant')
      render(<App />)
      await waitFor(() => expect(engine.demo).toHaveBeenLastCalledWith(projects[0], false, ...projects[0].featured.screens))
      let arrive
      loadPicture.mockImplementation(() => new Promise(resolve => { arrive = resolve }))
      await user.click(screen.getByRole('button', { name: 'Replay' }))
      await user.click(screen.getByRole('button', { name: 'NotchRouter' }))
      await waitFor(() => expect(engine.demo).toHaveBeenLastCalledWith(projects[1], true))
      engine.demo.mockClear()
      await act(async () => arrive('late'))
      expect(engine.demo).not.toHaveBeenCalled()
    })

    it('says when a demo’s pictures didn’t load, and tries again', async () => {
      const user = userEvent.setup()
      loadPicture.mockImplementation(async () => null)
      window.history.replaceState(null, '', '/room#draft-assistant')
      render(<App />)
      const retry = await screen.findByRole('button', { name: /didn’t load/ })
      loadPicture.mockImplementation(async src => src)
      await user.click(retry)
      expect(await screen.findByRole('button', { name: 'Replay' })).toBeInTheDocument()
      expect(engine.demo).toHaveBeenLastCalledWith(projects[0], true, ...projects[0].featured.screens)
    })

    it('opens a football tool from the TV, and returns there', async () => {
      const user = userEvent.setup()
      window.history.replaceState(null, '', '/room#football')
      render(<App />)
      await screen.findByRole('button', { name: 'Enter room' })
      await user.click(screen.getByRole('button', { name: /^Start\/Sit Predictor/ }))
      await title('Start/Sit Predictor')
      expect(engine.focus).toHaveBeenLastCalledWith('monitor', false, false)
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
