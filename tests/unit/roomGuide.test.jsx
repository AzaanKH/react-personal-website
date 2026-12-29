import { expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import HomePage from '../../src/pages/HomePage'

// The labels are the only way from the map to its areas, so they can't be for a mouse alone.
it('tells what is behind a label while it is pointed at, then lists the projects again', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
  render(<HomePage />)
  const label = within(screen.getByRole('navigation', { name: 'Around the room' })).getByRole('button', { name: 'About & blog' })
  fireEvent.pointerEnter(label, { pointerType: 'mouse' })
  expect(screen.getByText(/Latest post/)).toBeInTheDocument()
  fireEvent.pointerLeave(label)
  expect(screen.queryByText(/Latest post/)).toBeNull()
  expect(within(screen.getByRole('region', { name: 'Projects' })).getAllByRole('link')).toHaveLength(5)
})

it('reaches every area from the room’s labels with the keyboard, and comes back to the label', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
  const user = userEvent.setup()
  render(<HomePage />)
  const labels = within(screen.getByRole('navigation', { name: 'Around the room' })).getAllByRole('button')
  expect(labels.map(label => label.getAttribute('aria-label'))).toEqual(['Projects', 'TV & games', 'Shelf', 'Seattle', 'About & blog'])
  labels[2].focus()
  await user.keyboard('{Enter}')
  expect(await screen.findByRole('heading', { name: 'The shelf' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Room overview' }))
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Shelf' })).toHaveFocus())
})
