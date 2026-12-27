import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import RoomPage from '../../src/pages/RoomPage'
import { objectById, objectsOnWall, roomCard } from '../../src/data/room'
import interests from '../../src/data/interests.json'
import { SteamStatus } from '../../src/components/room/LiveBits'

describe('desktop room collections', () => {
  it('features the current book and opens the plushies from Keepsakes', () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    window.history.replaceState(null, '', '/room#view-shelf')
    render(<RoomPage />)
    const book = screen.getByRole('button', { name: /Currently reading.*Designing Data-Intensive Applications/ })
    expect(book).toHaveTextContent('Currently reading')
    expect(book.querySelector('img')).toHaveAttribute('src', '/room/books/ddia-2.webp')
    fireEvent.click(screen.getByRole('button', { name: 'Keepsakes' }))
    expect(window.location.hash).toBe('#shelf-keepsakes')
    const toys = screen.getByRole('button', { name: 'Minion trio' })
    expect(toys.querySelector('img')).toHaveAttribute('src', '/room/minions.png')
    fireEvent.click(toys)
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Minion trio')
  })

  it('focuses the card itself after a tap, and Close after a keyboard open', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    window.history.replaceState(null, '', '/room#view-shelf')
    render(<RoomPage />)
    const user = userEvent.setup()
    const book = screen.getByRole('button', { name: /Currently reading.*Designing Data-Intensive Applications/ })

    // iOS Safari drew Close's focus ring after a tap.
    await user.click(book)
    expect(screen.getByRole('dialog')).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()

    // A keyboard open leaves focus to showModal, which puts it on Close (jsdom has no
    // showModal, so only the half that's ours is checked here).
    book.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog')).not.toHaveFocus()
  })

  it('shows just one TV collection and expands to all its posters', () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({})))
    window.history.replaceState(null, '', '/room#view-screen')
    render(<RoomPage />)
    for (const [label, id] of [['Movies','movies'], ['TV shows','shows'], ['Anime','anime']]) {
      fireEvent.click(screen.getByRole('button', { name: label }))
      const area = within(screen.getByRole('region', { name: label }))
      expect(area.getAllByRole('link')).toHaveLength(3)
      fireEvent.click(area.getByRole('button', { name: /Show all/ }))
      expect(area.getAllByRole('link')).toHaveLength(interests[id].length)
      expect(window.location.hash).toBe('#' + id)
      expect(document.querySelectorAll('.clay-selection .mobile-posters')).toHaveLength(1)
    }
  })

  it('keeps the original review, link and object identity on both routes to a favorite', () => {
    expect(roomCard('dark-knight')).toMatchObject({
      id: 'dark-knight', line: objectById('dark-knight').line, href: { label: 'View on TMDB' },
    })
    expect(roomCard('elden-ring').href.label).toBe('Steam store')
    expect(roomCard('smg2')).toMatchObject({ oneUp: true, href: { label: 'View on IGDB' } })
  })

  it('assigns each saved game to one device, with favorites on every console and the PC', () => {
    const games = interests.games
    const devices = [...objectsOnWall('screen').map(item => [item.platform]), objectById('pc').games.platforms]
    for (const list of devices) expect(games.some(game => list.includes(game.platform))).toBe(true)
    for (const game of games) expect(devices.filter(list => list.includes(game.platform))).toHaveLength(1)
  })

  it.each([true, false])('distinguishes a live Steam game from recent activity (live = %s)', async live => {
    const player = live ? { gameid: '699', gameextrainfo: 'Playing today' } : {}
    const recent = { name: 'Last weekend', appid: 123, playtime_2weeks: 60 }
    vi.stubGlobal('fetch', vi.fn(async url => Response.json({
      response: url.includes('profile') ? { players: [player] } : { games: [recent] },
    })))
    const onOpen = vi.fn()
    render(<SteamStatus onOpen={onOpen} />)
    const title = live ? 'Playing today' : 'Last weekend'
    const game = await screen.findByRole('button', { name: new RegExp(title) })
    expect(game).toHaveTextContent(live ? 'Now playing' : 'Recently played')
    fireEvent.click(game)
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ title }))
  })

  it('never calls hours from yesterday the last two weeks, even when they beat an older copy', async () => {
    const HOUR = 60 * 60 * 1000
    const answer = (name, age) => ({ response: { games: [{ name, appid: 123, playtime_2weeks: 60 }] }, _metadata: { timestamp: new Date(Date.now() - age).toISOString() } })
    localStorage.setItem('steam_cache_recent', JSON.stringify({ data: answer('Yesterday', 20 * HOUR), timestamp: Date.now() - 20 * HOUR }))
    vi.stubGlobal('fetch', vi.fn(async url => Response.json(url.includes('profile') ? { response: { players: [{}] } } : answer('Older copy', 22 * HOUR))))
    render(<SteamStatus onOpen={() => {}} />)
    expect(await screen.findByRole('button', { name: /Yesterday/ })).not.toHaveTextContent('last two weeks')
  })

  it('leaves an old visit’s game off the Setup card, which has no date', () => {
    const data = { response: { games: [{ name: 'Last month', appid: 123, playtime_2weeks: 60 }] } }
    localStorage.setItem('steam_cache_recent', JSON.stringify({ data, timestamp: Date.now() - 24 * 60 * 60 * 1000 }))
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    render(<SteamStatus onOpen={() => {}} />)
    expect(screen.queryByRole('button', { name: /Last month/ })).toBeNull()
  })
})
