import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import ProjectsPage from '../../src/pages/ProjectsPage'

// Reports every observed element as on screen, so the demo cycles.
class VisibleObserver {
  constructor(callback) { this.callback = callback }
  observe(target) { this.callback([{ isIntersecting: true, intersectionRatio: 1, target }], this) }
  unobserve() {}
  disconnect() {}
  takeRecords() { return [] }
}

describe('NotchRouter demo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('IntersectionObserver', VisibleObserver)
  })
  afterEach(() => vi.useRealTimers())

  const caption = (text) => screen.queryByText(text)
  const advance = () => act(() => { vi.advanceTimersByTime(3000) })

  it('cycles while on screen and stops when paused', () => {
    render(<ProjectsPage slug="notchrouter" />)
    expect(caption('Claude Code is working')).toBeInTheDocument()

    // 2.6 s working, then the pointer grows the surface for 0.45 s before the peek opens.
    advance()
    expect(caption('Activity shortcuts')).toBeInTheDocument()
    advance()
    expect(caption('Activity shortcuts')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Pause animation' }))

    advance()
    advance()
    expect(caption('Activity shortcuts')).toBeInTheDocument()

    // The peek holds longer (3 s) than a collapsed state, and resuming restarts its timer.
    fireEvent.click(screen.getByRole('button', { name: 'Play animation' }))
    act(() => { vi.advanceTimersByTime(2900) })
    expect(caption('Activity shortcuts')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(100) })
    expect(caption('Approval requested')).toBeInTheDocument()
  })
})
