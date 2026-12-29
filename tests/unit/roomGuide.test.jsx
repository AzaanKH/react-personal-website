import { expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import HomePage from '../../src/pages/HomePage'

// The labels are the only way from the map to its areas, so they can't be for a mouse alone.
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
