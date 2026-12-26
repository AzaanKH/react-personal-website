import { render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import GamingSection from '../../src/components/interests/GamingSection'

const game = (appid, name) => ({ appid, name, playtime_2weeks: 60, playtime_forever: 600 })
const HADES = game(1145360, 'Hades')
const CELESTE = game(504230, 'Celeste')
const PLAYING = { players: [{ gameid: '1145360', gameextrainfo: 'Hades' }] }

// Each endpoint answers when the test says so.
function heldSteam() {
  const answers = {}
  vi.stubGlobal('fetch', vi.fn((url) => new Promise((resolve) => {
    answers[new URL(url, 'http://site.test').searchParams.get('endpoint')] = (response, status = 200) =>
      resolve(Response.json(response ? { response } : { error: 'Steam API timed out' }, { status }))
  })))
  return answers
}

const save = (endpoint, response, age) =>
  localStorage.setItem(`steam_cache_${endpoint}`, JSON.stringify({ data: { response }, timestamp: Date.now() - age }))

const shelf = (title) => screen.getByRole('heading', { level: 4, name: title }).closest('.mobile-posters')
const placeholders = (title) => shelf(title).querySelectorAll('li[aria-hidden] > div').length
const show = () => render(<GamingSection compact pcOnly onOpen={() => {}} />)

describe('PC games shelves', () => {
  it('keeps each shelf’s place until its own games land', async () => {
    const steam = heldSteam()
    show()
    expect(placeholders('Recently played')).toBe(3)
    expect(placeholders('Most played')).toBe(3)

    steam.recent({ games: [HADES, CELESTE] })
    expect(await screen.findByRole('link', { name: 'Hades' })).toBeInTheDocument()
    expect(shelf('Recently played')).toContainElement(screen.getByRole('link', { name: 'Hades' }))
    expect(placeholders('Recently played')).toBe(0)
    // The other shelf is still on its way, and the status line says so.
    expect(placeholders('Most played')).toBe(3)
    expect(screen.getByRole('status')).toHaveTextContent('Loading Steam data…')

    steam.games({ games: [HADES, CELESTE] })
    await waitFor(() => expect(within(shelf('Most played')).getByRole('link', { name: 'Celeste' })).toBeInTheDocument())
    expect(screen.getByRole('status')).toHaveTextContent(/^Updated/)
  })

  it('keeps the place of a shelf that failed, and says so', async () => {
    const steam = heldSteam()
    show()
    steam.profile({ players: [{}] })
    steam.recent({ games: [HADES, CELESTE] })
    steam.games(null, 504)
    await waitFor(() => expect(shelf('Most played')).toHaveTextContent('Could not be loaded'))
    expect(placeholders('Most played')).toBe(3)
    expect(within(shelf('Recently played')).getByRole('link', { name: 'Hades' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Some data didn’t load')
  })

  it('names a game being played in the heading, not in a banner that would move the shelves', async () => {
    save('recent', { games: [HADES, CELESTE] }, 26 * 3600_000)
    save('games', { games: [HADES, CELESTE] }, 26 * 3600_000)
    const steam = heldSteam()
    show()
    const first = shelf('Recently played').parentElement.children[1]
    expect(first).toBe(shelf('Recently played'))

    steam.profile(PLAYING)
    const note = await within(shelf('Recently played')).findByText('Now playing')
    expect(note.parentElement).toHaveTextContent('Now playing Hades')
    // Nothing came in above it.
    expect(shelf('Recently played').parentElement.children[1]).toBe(first)
  })

  it('shows the banner when it’s there from the first frame', () => {
    save('profile', PLAYING, 1000)
    save('recent', { games: [HADES, CELESTE] }, 1000)
    save('games', { games: [HADES, CELESTE] }, 1000)
    heldSteam()
    show()
    expect(screen.getByText('Now playing')).toBeInTheDocument()
    expect(within(shelf('Recently played')).getByText('Last two weeks')).toBeInTheDocument()
  })
})
