import { render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import GamingSection from '../../src/components/interests/GamingSection'

const game = (appid, name) => ({ appid, name, playtime_2weeks: 60, playtime_forever: 600 })
const HADES = game(1145360, 'Hades')
const CELESTE = game(504230, 'Celeste')

// Steam answers when the test says so. An endpoint left out fails.
function heldSteam() {
  let release
  const held = new Promise((resolve) => { release = resolve })
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    const response = (await held)[new URL(url, 'http://site.test').searchParams.get('endpoint')]
    return Response.json(response ? { response } : { error: 'Steam API timed out' }, { status: response ? 200 : 504 })
  }))
  return release
}

const save = (endpoint, games) =>
  localStorage.setItem(`steam_cache_${endpoint}`, JSON.stringify({ data: { response: { games } }, timestamp: Date.now() - 26 * 3600_000 }))

const shelf = (title) => screen.getByRole('heading', { level: 4, name: title }).closest('.mobile-posters')
const show = () => render(<GamingSection compact pcOnly onOpen={() => {}} />)
const YESTERDAY = /^Updated [A-Z][a-z]+ \d+/

describe('PC games shelves', () => {
  it('shows the saved shelves, with their date, until Steam answers', async () => {
    save('recent', [HADES])
    save('games', [HADES, CELESTE])
    const answer = heldSteam()
    show()
    expect(within(shelf('Recently played')).getByRole('link', { name: 'Hades' })).toBeInTheDocument()
    expect(within(shelf('Most played')).getByRole('link', { name: 'Celeste' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Loading Steam data')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent(YESTERDAY)

    answer({ profile: { players: [{ gameid: '504230', gameextrainfo: 'Celeste' }] }, recent: { games: [CELESTE] }, games: { games: [HADES] } })
    expect(await within(shelf('Recently played')).findByRole('link', { name: 'Celeste' })).toBeInTheDocument()
    expect(within(shelf('Most played')).queryByRole('link', { name: 'Celeste' })).toBeNull()
    expect(screen.getByText('Now playing')).toBeInTheDocument()
    expect(screen.getByRole('status')).not.toHaveTextContent(YESTERDAY)
  })

  it('gives saved games the small covers too', () => {
    save('recent', [{ ...HADES, art: { capsule: 'https://art.test/2x.jpg', header: 'https://art.test/header.jpg', capsuleSmall: 'https://art.test/1x.jpg' } }])
    save('games', [CELESTE])
    heldSteam()
    show()
    const cover = within(shelf('Recently played')).getByRole('link', { name: 'Hades' }).querySelector('img')
    expect(cover).toHaveAttribute('srcset', 'https://art.test/1x.jpg 300w, https://art.test/2x.jpg 600w')
  })

  it('keeps the saved shelves when every call fails, and says so', async () => {
    save('recent', [HADES])
    save('games', [CELESTE])
    const answer = heldSteam()
    show()
    answer({})
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Some Steam data could not be loaded'))
    expect(screen.getByRole('status')).toHaveTextContent(YESTERDAY)
    expect(within(shelf('Recently played')).getByRole('link', { name: 'Hades' })).toBeInTheDocument()
    expect(within(shelf('Most played')).getByRole('link', { name: 'Celeste' })).toBeInTheDocument()
  })

  it('waits for the answers when only one shelf is saved', async () => {
    save('recent', [HADES])
    const answer = heldSteam()
    show()
    expect(screen.getByLabelText('Loading Steam data')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Recently played' })).toBeNull()

    answer({})
    expect(await screen.findByRole('heading', { name: 'Recently played' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Loading Steam data')).toBeNull()
  })
})
