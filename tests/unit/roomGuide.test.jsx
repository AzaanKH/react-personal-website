import { expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import HomePage from '../../src/pages/HomePage'

it('offers a keyboard-accessible collection index without opening the tour', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
  const user = userEvent.setup()
  render(<HomePage />)
  const summary = screen.getByText('Browse all collections')
  summary.focus()
  await user.keyboard('{Enter}')
  const index = within(screen.getByRole('navigation', { name: 'All collections' }))
  expect(index.getByRole('link', { name: 'TV shows' })).toHaveAttribute('href', '#shows')
  expect(index.getByRole('link', { name: 'Keepsakes' })).toHaveAttribute('href', '#shelf-keepsakes')
  fireEvent.keyDown(summary, { key: 'Escape' })
  expect(summary.closest('details')).not.toHaveAttribute('open')
  expect(summary).toHaveFocus()
  expect(screen.queryByText('Start with a project')).toBeNull()
})
