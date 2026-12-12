import { expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import RoomPage from '../../src/pages/RoomPage'

it('offers a keyboard-accessible jump to the collections without launching the tour', () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
  const scroll = vi.fn()
  const { container } = render(<RoomPage />)
  const section = container.querySelector('#screen')
  section.scrollIntoView = scroll
  fireEvent.click(screen.getByRole('button', { name: 'Scroll to collections' }))
  expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }))
  expect(section.querySelector('h2')).toHaveFocus()
  expect(screen.queryByText('This is my room')).toBeNull()
})
