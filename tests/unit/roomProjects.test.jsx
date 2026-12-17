import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import Diorama, { RoomOverview } from '../../src/studio/Diorama'
import { projects } from '../../src/data/projects'

const updateScreen = vi.hoisted(() => vi.fn())
vi.mock('../../src/studio/camera', () => ({
  mountRoom: () => ({ light() {}, focus() {}, dispose() {}, project: updateScreen }),
}))

describe('projects in the room', () => {
  beforeEach(() => {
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

  it('restores the stream when leaving Desk view on the homepage', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    const user = userEvent.setup()
    try {
      render(<Diorama />)
      const desk = await screen.findByRole('button', { name: 'Desk view' })
      await user.click(desk)
      expect(screen.getByRole('link', { name: 'Audeze Maxwell headset' })).toHaveAttribute('href', '/room#headset')
      expect(updateScreen).toHaveBeenLastCalledWith(projects[0])
      await user.click(screen.getByRole('button', { name: 'Reset view' }))
      expect(updateScreen).toHaveBeenLastCalledWith(undefined)
      expect(screen.queryByRole('group', { name: 'Desk projects' })).toBeNull()
    } finally {
      context.mockRestore()
    }
  })

  it('keeps the desk monitor, project selector and case study link in sync', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    const user = userEvent.setup()
    try {
      render(<RoomOverview />)
      await screen.findByRole('button', { name: 'Enter room' })
      const walls = within(screen.getByRole('navigation', { name: 'Walls' }))
      await user.click(walls.getByRole('link', { name: /The desk/ }))
      const equipment = screen.getByRole('group', { name: 'Equipment' })
      expect(equipment).not.toHaveTextContent('NotchRouter')
      const demo = document.querySelector('[data-wall="notchrouter"]')
      const selector = within(await screen.findByRole('group', { name: 'Desk projects' }))
      const check = project => {
        expect(demo.style.visibility).toBe(project.slug === 'notchrouter' ? 'visible' : 'hidden')
        expect(updateScreen).toHaveBeenLastCalledWith(project)
        expect(selector.getByRole('link')).toHaveAttribute('href', '/projects/' + project.slug)
        expect(screen.getByRole('link', { name: `Open ${project.name} case study` })).toHaveAttribute('href', '/projects/' + project.slug)
      }
      check(projects[0])
      await user.click(selector.getByRole('button', { name: 'Previous project' }))
      check(projects.at(-1))
      await user.click(selector.getByRole('button', { name: 'Next project' }))
      check(projects[0])
      const list = within(screen.getByRole('region', { name: 'The desk' }))
      const second = list.getAllByRole('link')[1]
      fireEvent.focus(second)
      check(projects[1])
      await user.click(walls.getByRole('button', { name: 'Room overview' }))
      expect(updateScreen).toHaveBeenLastCalledWith(undefined)
    } finally {
      context.mockRestore()
    }
  })
})
