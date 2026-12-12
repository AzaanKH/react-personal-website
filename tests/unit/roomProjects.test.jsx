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
    const links = label => within(screen.getByRole('navigation', { name: label }))
      .getAllByRole('link').map(a => a.getAttribute('href'))
    expect(links('Project case studies')).toEqual(projects.map(project => '/projects/' + project.slug))
    expect(links('Fantasy football projects')).toEqual(['/projects/draft-assistant', '/projects/start-sit'])
  })

  it('connects the book about distributed systems to the Paxos case study', async () => {
    window.history.replaceState(null, '', '/room#ddia')
    render(<App />)
    const link = within(screen.getByRole('dialog')).getByRole('link', { name: 'My Paxos case study' })
    expect(link).toHaveAttribute('href', '/projects/paxos')
    await userEvent.setup().click(link)
    expect(await screen.findByRole('button', { name: 'Close Paxos Replicated State Machine case study' }))
      .toHaveAttribute('aria-expanded', 'true')
  })

  it('restores the stream when leaving Desk view on the homepage', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    const user = userEvent.setup()
    try {
      render(<Diorama />)
      const desk = await screen.findByRole('button', { name: 'Desk view' })
      await user.click(desk)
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
      const selector = within(await screen.findByRole('group', { name: 'Desk projects' }))
      const check = project => {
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
