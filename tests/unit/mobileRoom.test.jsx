import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RoomPage from '../../src/pages/RoomPage'
import { CURRENT_READ, objectsOnWall } from '../../src/data/room'
import { resetSleeper } from '../../src/hooks/useSleeper'
import interests from '../../src/data/interests.json'

afterEach(resetSleeper)

const focus = vi.fn()
vi.mock('../../src/studio/camera', () => ({
  mountRoom: () => ({ light() {}, focus, dispose() {}, project() {} }),
}))

function renderPhone(hash = '') {
  window.history.replaceState(null, '', '/room?ref=test' + hash)
  const match = window.matchMedia
  const layout = match('(max-width: 760px)')
  layout.matches = true
  window.matchMedia = query => query.includes('max-width: 760px') ? layout : match(query)
  const result = render(<RoomPage />)
  return {
    ...result,
    desktop() {
      layout.matches = false
      act(() => layout.addEventListener.mock.calls[0][1]())
    },
  }
}

function changeHash(hash) {
  act(() => {
    window.history.replaceState(null, '', '/room' + hash)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

const button = name => screen.getByRole('button', { name })
const choose = name => fireEvent.click(button(name))

describe('the room on a phone', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
  })

  it('starts with just the map and four destinations, even without WebGL', () => {
    renderPhone()
    expect(screen.getByRole('navigation', { name: 'Room areas' }).querySelectorAll('a')).toHaveLength(4)
    expect(screen.queryByRole('region')).toBeNull()
    expect(screen.queryByText('Scroll to collections')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Inside view' })).toBeNull()
    choose('Quick tour')
    const tour = screen.getByRole('dialog', { name: 'Explore the room' })
    // Inside the wrapper that animates its height, right above the directory.
    expect(tour.parentElement.nextElementSibling).toBe(screen.getByRole('navigation', { name: 'Room areas' }))
    expect(within(tour).getByText(/1 of 2/)).toBeInTheDocument()
    choose('Next')
    expect(within(tour).getByText(/2 of 2/)).toBeInTheDocument()
    expect(document.querySelector('[data-tour=secrets]')).toHaveClass('room-tour-target')
  })

  it('restores focus to Quick tour after skipping or finishing', async () => {
    renderPhone()
    const trigger = button('Quick tour')
    fireEvent.click(trigger)
    choose('Skip')
    await waitFor(() => expect(trigger).toHaveFocus())
    fireEvent.click(trigger)
    choose('Next')
    choose('Start exploring')
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('selects just one TV collection and returns to the map in a single Back step', async () => {
    const { container } = renderPhone()
    fireEvent.click(container.querySelector('[data-wall=screen]'))
    expect(screen.getByRole('heading', { name: 'TV' })).toHaveFocus()
    const area = within(screen.getByRole('region', { name: 'TV' }))
    for (const { title } of objectsOnWall('screen')) expect(area.getByRole('button', { name: title })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Video games' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Fantasy football' })).toBeNull()
    choose('Movies')
    expect(button('Movies')).toHaveAttribute('aria-pressed', 'true')
    expect(window.location.hash).toBe('#movies')
    expect(document.getElementById('movies')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Xbox 360' })).toBeNull()
    choose('Fantasy football')
    expect(window.location.hash).toBe('#football')
    expect(screen.getByRole('navigation', { name: 'Fantasy football projects' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Video games' })).toBeNull()
    choose('Room')
    await screen.findByRole('navigation', { name: 'Room areas' })
    expect(window.location.hash).toBe('')
    expect(window.location.search).toBe('?ref=test')
  })

  it('asks for the fantasy score of a visitor who stays at the TV, not one passing by', async () => {
    vi.useFakeTimers()
    try {
      renderPhone()
      const leagues = () => fetch.mock.calls.filter(([url]) => String(url).includes('/leagues/nfl/'))
      const stay = (hash, ms) => {
        changeHash(hash)
        return act(() => vi.advanceTimersByTimeAsync(ms))
      }
      await stay('#view-screen', 1000)
      await stay('#view-desk', 5000)
      expect(leagues()).toHaveLength(0)
      await stay('#view-screen', 2000)
      expect(leagues()).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps both scores, player names and game status available in the expanded matchup', async () => {
    localStorage.setItem('sleeper_summary_v5', JSON.stringify({
      fetchedAt: Date.now(), season: '2026', teamName: 'Amon a Plane to London',
      rank: 2, totalTeams: 10, pointsFor: 1994.3, record: { wins: 18, losses: 8 },
      matchup: {
        week: 14, myPoints: 120.1, opponentPoints: 113.4,
        myLineup: [{ slot: 'RB', playerId: 'one', points: 0 }],
        opponentLineup: [{ slot: 'QB', playerId: 'two', points: 19.6 }],
        gameStatus: { KC: 'scheduled', CLE: 'complete' },
      },
    }))
    localStorage.setItem('nfl_players_v1', JSON.stringify({
      savedAt: Date.now(),
      players: { one: ['Kenneth Walker III', 'RB', 'KC'], two: ['Shedeur Sanders', 'QB', 'CLE'] },
    }))
    renderPhone('#football')
    choose('Show lineups')
    const football = within(screen.getByRole('region', { name: 'Fantasy football' }))
    expect(await football.findByText('Kenneth Walker III')).toBeInTheDocument()
    expect(football.getByText('Yet to play')).toBeInTheDocument()
    expect(football.getByText('Shedeur Sanders')).toBeInTheDocument()
    expect(football.getByText('19.60')).toBeInTheDocument()
    expect(football.getByText('120.10')).toBeInTheDocument()
    expect(football.getByText('113.40')).toBeInTheDocument()
    choose('Hide lineups')
    expect(button('Show lineups')).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps shelf favorites separate from the TV library when resizing', () => {
    const { desktop } = renderPhone('#view-shelf')
    expect(button(/Designing Data/)).toHaveTextContent('Currently reading')
    expect(button(/Designing Data/)).toHaveTextContent(`${CURRENT_READ.progress}% through`)
    choose('Movies')
    expect(window.location.hash).toBe('#shelf-movies')
    expect(button('The Dark Knight')).toBeInTheDocument()
    expect(document.getElementById('movies')).toBeNull()
    choose('Keepsakes')
    expect(window.location.hash).toBe('#shelf-keepsakes')
    expect(button('Minion trio').querySelector('img')).toHaveAttribute('src', '/room/minions.png')
    desktop()
    expect(button('Keepsakes')).toHaveAttribute('aria-pressed', 'true')
    expect(button('Minion trio')).toBeInTheDocument()
  })

  it('dismisses Secrets without navigating away from an open area', () => {
    renderPhone('#view-desk')
    const secrets = button(/Secrets/)
    fireEvent.click(secrets)
    expect(secrets).toHaveAttribute('aria-expanded', 'true')
    fireEvent.keyDown(secrets, { key: 'Escape' })
    expect(secrets).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(secrets)
    fireEvent.pointerDown(button('Setup'))
    expect(secrets).toHaveAttribute('aria-expanded', 'false')
    expect(button('Setup')).toHaveAttribute('aria-pressed', 'true')
    expect(window.location.hash).toBe('#view-desk')
  })

  it('keeps the desk setup, projects and window usable with a still picture', () => {
    renderPhone('#view-desk')
    expect(button('The PC')).toBeInTheDocument()
    choose('Audeze Maxwell headset')
    expect(screen.getByRole('dialog')).toHaveTextContent('90 mm planar magnetic')
    choose('Close')
    expect(screen.queryByRole('link', { name: /NotchRouter/ })).toBeNull()
    choose('Projects')
    expect(window.location.hash).toBe('#desk-projects')
    // Nothing to fly to, so the rows go straight to the case studies.
    expect(screen.queryByRole('button', { name: /NotchRouter/ })).toBeNull()
    expect(screen.getByRole('link', { name: /NotchRouter/ })).toHaveAttribute('href', '/projects/notchrouter')
    expect(screen.getByRole('link', { name: /Paxos/ })).toHaveAttribute('href', '/projects/paxos')
    expect(screen.queryByText('More from my desk')).toBeNull()
    choose('Room')
    expect(window.location.href).toMatch(/\/room\?ref=test$/)
    fireEvent.click(screen.getByRole('link', { name: /Window/ }))
    const photo = button(/Next photo from Kerry Park/)
    const initial = photo.getAttribute('aria-label')
    const image = photo.querySelector('img')
    const firstSrc = image.src
    fireEvent.click(within(photo).getByText('Next photo'))
    expect(image.src).not.toBe(firstSrc)
    expect(photo).not.toHaveAttribute('aria-label', initial)
    fireEvent.click(photo)
    fireEvent.click(photo)
    expect(image.src).toBe(firstSrc)
    expect(screen.getByRole('link', { name: /Write to me/ })).toHaveAttribute('href', '/contact')
    expect(screen.queryByRole('navigation', { name: 'Project case studies' })).toBeNull()
  })

  it('opens object links in the matching collection and restores focus on close', () => {
    renderPhone('#ddia')
    expect(screen.getByRole('dialog', { name: /Designing Data/ })).toBeInTheDocument()
    choose('Close')
    expect(button(/Designing Data/)).toHaveFocus()
    expect(window.location.search + window.location.hash).toBe('?ref=test#view-shelf')
    expect(button('Books')).toHaveAttribute('aria-pressed', 'true')
    changeHash('#smg2')
    expect(screen.getByRole('dialog', { name: 'Super Mario Galaxy 2' })).toBeInTheDocument()
    choose('Close')
    expect(button('Games')).toHaveAttribute('aria-pressed', 'true')
    expect(button('Super Mario Galaxy 2')).toHaveFocus()
    expect(window.location.hash).toBe('#shelf-games')
    changeHash('#helmet')
    choose('Close')
    expect(button('Keepsakes')).toHaveAttribute('aria-pressed', 'true')
    expect(button('Halo helmet')).toHaveFocus()
  })

  it('shows one static row per media shelf and expands the full list on demand', () => {
    const { container } = renderPhone('#shows')
    expect(screen.getByRole('heading', { name: 'TV' })).toHaveFocus()
    expect(button('TV shows')).toHaveAttribute('aria-pressed', 'true')
    expect(container.querySelector('.carousel-viewport')).toBeNull()
    for (const [id, label] of [['shows', 'TV shows'], ['anime', 'Anime'], ['movies', 'Movies']]) {
      choose(label)
      expect(window.location.hash).toBe('#' + id)
      expect(container.querySelectorAll('#movies, #shows, #anime')).toHaveLength(1)
      const shelf = within(document.getElementById(id))
      expect(shelf.getAllByRole('link')).toHaveLength(3)
      fireEvent.click(shelf.getByRole('button', { name: /Show all/ }))
      expect(shelf.getAllByRole('link')).toHaveLength(interests[id].length)
      fireEvent.click(shelf.getByRole('button', { name: /Collapse/ }))
    }
    const movie = screen.getByRole('link', { name: 'The Dark Knight' })
    expect(movie.querySelector('img')).toHaveAttribute('src', '/room/movies/dark-knight.jpg')
    fireEvent.click(movie)
    expect(screen.getByRole('dialog', { name: 'The Dark Knight' })).toBeInTheDocument()
    choose('Close')
    changeHash('#gaming')
    expect(screen.getByRole('heading', { name: 'Desk' })).toHaveFocus()
    expect(button('PC games')).toHaveAttribute('aria-pressed', 'true')
    expect(document.getElementById('movies')).toBeNull()
  })

  it('keeps camera, shelf labels and filters in sync on a single canvas', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    try {
      const { container } = renderPhone()
      const canvas = container.querySelector('canvas')
      fireEvent.click(await screen.findByRole('button', { name: 'Inside view' }))
      fireEvent.click(screen.getByRole('link', { name: /Shelf/ }))
      expect(focus).toHaveBeenLastCalledWith('shelf', true, false)
      fireEvent.click(container.querySelector('[data-wall=games]'))
      expect(button('Games')).toHaveFocus()
      expect(button('Super Mario Galaxy 2')).toBeInTheDocument()
      expect(container.querySelector('canvas')).toBe(canvas)
      fireEvent.keyDown(button('Games'), { key: 'Escape' })
      await waitFor(() => expect(focus).toHaveBeenLastCalledWith('home', true, false))
      choose('Outside view')
      expect(focus).toHaveBeenLastCalledWith('home', false, false)
    } finally {
      context.mockRestore()
    }
  })

  it('flies back from its own button, and jumps after a swipe Safari has animated', async () => {
    vi.stubGlobal('WebGL2RenderingContext', class {})
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})
    try {
      const { container } = renderPhone()
      const phone = window.matchMedia
      window.matchMedia = query => query.includes('coarse') ? { ...phone(query), matches: true } : phone(query)
      await waitFor(() => expect(focus).toHaveBeenCalled())
      const overview = container.querySelector('.clay-overview')
      const desk = () => container.querySelector('.mobile-directory [data-view=desk]')

      fireEvent.click(desk())
      expect(focus).toHaveBeenLastCalledWith('desk', false, false)
      choose('Room')
      await waitFor(() => expect(focus).toHaveBeenLastCalledWith('home', false, false))

      // The flag for our own Back clears just after its popstate.
      await act(() => new Promise(resolve => setTimeout(resolve, 20)))
      fireEvent.click(desk())
      act(() => window.history.back())
      await waitFor(() => expect(focus).toHaveBeenLastCalledWith('home', false, true))
      expect(overview).toHaveAttribute('data-swiped')
      fireEvent.click(desk())
      expect(focus).toHaveBeenLastCalledWith('desk', false, false)
      expect(overview).not.toHaveAttribute('data-swiped')
    } finally {
      context.mockRestore()
    }
  })

  it('marks the project that was open, however it was opened', () => {
    const { container } = renderPhone('#start-sit')
    const marked = () => container.querySelector('[data-active]')?.dataset.project ?? container.querySelector('[data-active]')?.textContent
    choose('Projects')
    expect(marked()).toMatch(/start.sit/i)
    changeHash('#paxos')
    choose('Projects')
    expect(marked()).toMatch(/paxos/i)
  })

  it('restores the desktop directory and keeps its tour alongside the guide', async () => {
    const { desktop, container } = renderPhone()
    choose('Quick tour')
    desktop()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Browse all collections')).toBeInTheDocument()
    expect(container.querySelectorAll('.clay-directory a')).toHaveLength(4)
    expect(container.querySelector('.clay-selection')).toBeNull()
    expect(container.querySelector('.mobile-room')).toBeNull()
    choose('Show me around')
    const tour = screen.getByRole('dialog', { name: 'This is my room' })
    expect(container).toContainElement(tour)
    expect(tour.previousElementSibling).toHaveClass('room-guide')
    fireEvent.keyDown(within(tour).getByText('Next'), { key: 'Escape' })
    await waitFor(() => expect(button('Show me around')).toHaveFocus())
  })
})
