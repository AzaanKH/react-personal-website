import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'

describe('room scroll cue', () => {
  it('shows below the fold and goes once <main> (the app’s scroller) scrolls', async () => {
    // The cue remembers a dismissal for the page load, so start from a fresh module.
    vi.resetModules()
    const { default: ScrollCue } = await import('../../src/components/room/ScrollCue')
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
      return { top: this.id === 'screen' ? 2000 : 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }
    })
    const { container } = render(
      <main>
        <section id="screen" />
        <ScrollCue onGo={vi.fn()} />
      </main>,
    )
    expect(await screen.findByText('Scroll to the walls')).toBeInTheDocument()

    const main = container.querySelector('main')
    main.scrollTop = 200
    act(() => { fireEvent.scroll(main) })
    await waitFor(() => expect(screen.queryByText('Scroll to the walls')).toBeNull())
  })
})
