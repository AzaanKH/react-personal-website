import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import GamingSection from '../../src/components/interests/GamingSection'

const game = (appid, name, playedAt) => ({ appid, name, playtime_2weeks: 60, playtime_forever: 600, ...(playedAt && { rtime_last_played: Date.parse(playedAt) / 1000 }) })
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
const show = (onOpen = () => {}) => render(<GamingSection compact pcOnly onOpen={onOpen} />)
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

  describe('the card on top', () => {
    const card = () => document.querySelector('[data-activity] [aria-live]')
    const text = () => [...card().querySelectorAll(':scope > p, :scope > div > p:not([aria-hidden])')].map((line) => line.textContent).join(' | ')
    const playing = { players: [{ gameid: '504230', gameextrainfo: 'Celeste' }] }
    const idle = { players: [{}] }
    const library = { games: [game(620, 'Portal 2', '2025-03-04T12:00'), game(1145360, 'Hades', '2025-05-06T12:00')] }
    const refreshWith = (answers) => {
      heldSteam()(answers)
      fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    }

    it.each([
      ['the game played last, not the first recent one', { profile: idle, recent: { games: [game(620, 'Portal 2')] }, games: library }, 'Last playedMay 6, 2025 | Hades'],
      ['the live game', { profile: playing, recent: {}, games: library }, 'Now playing | Celeste'],
      ['the live game without a library', { profile: playing }, 'Now playing | Celeste'],
      ['only the past when the profile fails', { recent: {}, games: library }, 'Last playedMay 6, 2025 | Hades'],
      ['no Wallpaper Engine', { profile: { players: [{ gameid: '431960', gameextrainfo: 'Wallpaper Engine' }] }, recent: {}, games: library }, 'Last playedMay 6, 2025 | Hades'],
      ['a private library', { profile: idle, recent: {}, games: {} }, 'Last played | No recent games to show'],
      ['no answer at all', {}, 'Last played | Not available right now', 'Steam data is unavailable right now.'],
    ])('shows %s', async (_, answers, expected, status) => {
      const answer = heldSteam()
      show()
      expect(text()).toBe('\u00a0')
      answer(answers)
      await waitFor(() => expect(text()).toBe(expected))
      if (status) expect(screen.getByRole('status')).toHaveTextContent(status)
    })

    it('remembers a game it saw being played, on the next tab too', async () => {
      const answer = heldSteam()
      const { unmount } = show()
      answer({ profile: playing, recent: {}, games: library })
      await waitFor(() => expect(text()).toBe('Now playing | Celeste'))
      refreshWith({ profile: idle, recent: {}, games: library })
      await waitFor(() => expect(text()).toMatch(/^Last played.+ \| Celeste$/))
      unmount()
      show()
      expect(text()).toMatch(/^Last played.+ \| Celeste$/)
    })

    it('stops saying "Now playing" when a Refresh can’t tell', async () => {
      const answer = heldSteam()
      show()
      answer({ profile: playing, recent: {}, games: library })
      await waitFor(() => expect(text()).toBe('Now playing | Celeste'))
      refreshWith({ recent: {}, games: library })
      await waitFor(() => expect(text()).toMatch(/^Last played.+ \| Celeste$/))
    })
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

  it('never calls saved hours the last two weeks', async () => {
    save('recent', [HADES])
    save('games', [HADES])
    const answer = heldSteam()
    const onOpen = vi.fn()
    show(onOpen)
    const facts = () => {
      for (const title of ['Recently played', 'Most played']) fireEvent.click(within(shelf(title)).getByRole('link', { name: 'Hades' }))
      return onOpen.mock.calls.splice(0).map(([object]) => object.facts.map(({ k }) => k))
    }
    const saved = () => {
      expect(screen.getByText('Last two weeks')).toHaveClass('invisible')
      expect(within(shelf('Recently played')).queryByText('1h')).toBeNull()
      expect(facts().flat()).not.toContain('Last two weeks')
    }
    saved()
    answer({})
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('could not be loaded'))
    saved()

    const again = heldSteam()
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    again({ profile: { players: [{}] }, recent: { games: [HADES] }, games: { games: [HADES] } })
    expect(await within(shelf('Recently played')).findByText('1h')).toBeInTheDocument()
    expect(screen.getByText('Last two weeks')).not.toHaveClass('invisible')
    for (const labels of facts()) expect(labels).toContain('Last two weeks')
  })

  it('keeps a shelf the visitor is using, so focus has somewhere to be, until Refresh', async () => {
    save('recent', [HADES])
    save('games', [HADES, CELESTE])
    const answer = heldSteam()
    show()
    const link = within(shelf('Recently played')).getByRole('link', { name: 'Hades' })
    link.focus()
    answer({ profile: { players: [{}] }, recent: { games: [CELESTE] }, games: { games: [CELESTE] } })
    await waitFor(() => expect(within(shelf('Most played')).queryByRole('link', { name: 'Hades' })).toBeNull())
    expect(link).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent(YESTERDAY)

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(within(shelf('Recently played')).getByRole('link', { name: 'Celeste' })).toBeInTheDocument()
  })

  it.each([
    ['no recent game', [], [HADES]],
    ['nothing to show as most played', [HADES], [game(431960, 'Wallpaper Engine'), { ...CELESTE, playtime_forever: 0 }]],
  ])('waits when the saved answers have %s', (_, recent, games) => {
    save('recent', recent)
    save('games', games)
    heldSteam()
    show()
    expect(screen.getByLabelText('Loading Steam data')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /played/ })).toBeNull()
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
