// The player names in the fantasy lineups are fetched before the click that shows them.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import FantasySection from '../../src/components/interests/FantasySection'
import { resetNflPlayersCache } from '../../src/lib/nflPlayers'

const sleeper = vi.hoisted(() => ({ settled: true }))
vi.mock('../../src/hooks/useSleeper', () => ({
  useSleeper: () => ({ summary: sleeper.summary, settled: sleeper.settled, loading: false, error: null, lastUpdated: null }),
}))

const lineup = (playerId) => [{ slot: 'QB', playerId, points: 10 }]
const names = () => Response.json({ players: { 1: ['Made Up', 'QB', 'KC'], 2: ['Not Real', 'QB', 'LV'] } })
const pass = (ms) => act(() => vi.advanceTimersByTimeAsync(ms))
const click = () => fireEvent.click(screen.getByRole('button', { name: /lineups/ }))

describe('names in the lineups', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    sleeper.settled = true
    sleeper.summary = {
      season: '2026', teamName: 'My Team', record: { wins: 4, losses: 2, ties: 0 }, pointsFor: 700, rank: 2, totalTeams: 10,
      matchup: { week: 5, myPoints: 10, opponentPoints: 9, myLineup: lineup('1'), opponentLineup: lineup('2'), gameStatus: null },
    }
    vi.stubGlobal('fetch', vi.fn(async () => names()))
  })
  afterEach(() => {
    resetNflPlayersCache()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('are there at the click, asked for once the score has settled', async () => {
    sleeper.settled = false
    const { rerender } = render(<FantasySection />)
    await pass(5000)
    expect(fetch).not.toHaveBeenCalled()
    sleeper.settled = true
    rerender(<FantasySection />)
    await pass(1000)
    // Outside the browser's cache, where it could hold up the click's own request.
    expect(fetch.mock.calls).toEqual([['/api/nfl-players', { cache: 'no-store' }]])
    click()
    await pass(0)
    expect(screen.getByText('Made Up')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('come from the early request, also half way and with storage blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    fetch.mockImplementation(() => new Promise((resolve) => { setTimeout(() => resolve(names()), 1800) }))
    const first = render(<FantasySection />)
    await pass(1000)
    click()
    await pass(1100)
    expect(screen.getByText('Made Up')).toBeInTheDocument()
    first.unmount()
    render(<FantasySection />)
    await pass(1000)
    click()
    await pass(0)
    expect(screen.getByText('Made Up')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledOnce()
  })

  it.each([
    ['failed', () => Promise.resolve(new Response('', { status: 502 })), 10],
    ['hung for a while', () => new Promise(() => {}), 10],
    ['is hanging', () => new Promise(() => {}), 1, 2500],
  ])('are asked for again by the click when the early request %s', async (_, answer, seconds, wait = 0) => {
    fetch.mockImplementationOnce(answer)
    render(<FantasySection />)
    await pass(seconds * 1000)
    // Nothing is said, or tried again, until someone opens a lineup.
    expect(fetch).toHaveBeenCalledOnce()
    expect(screen.queryByText(/unavailable/)).toBeNull()
    click()
    await pass(wait)
    expect(screen.getByText('Made Up')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('aren’t asked for twice when the click comes before the score settles', async () => {
    fetch.mockImplementation(() => new Promise((resolve) => { setTimeout(() => resolve(names()), 1800) }))
    sleeper.settled = false
    const { rerender } = render(<FantasySection />)
    click()
    sleeper.settled = true
    rerender(<FantasySection />)
    await pass(3000)
    expect(screen.getByText('Made Up')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('say so when the click’s own request fails too, whatever the early one does', async () => {
    fetch.mockImplementationOnce(() => new Promise(() => {})).mockImplementation(async () => new Response('', { status: 502 }))
    render(<FantasySection />)
    await pass(5000)
    click()
    await pass(0)
    expect(screen.getByText('Player names are unavailable right now.')).toBeInTheDocument()
  })

  it.each([
    ['data is being saved', () => vi.stubGlobal('navigator', { connection: { saveData: true } })],
    ['the link is very slow', () => vi.stubGlobal('navigator', { connection: { effectiveType: '2g' } })],
    ['the browser is offline', () => vi.stubGlobal('navigator', { onLine: false })],
    ['the tab is hidden', () => vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')],
    ['a list was saved today', () => localStorage.setItem('nfl_players_v1', JSON.stringify({ savedAt: Date.now(), players: { 1: ['Saved Name', 'QB', 'KC'] } }))],
    ['there are no lineups', () => { sleeper.summary.matchup = null }],
  ])('aren’t fetched early when %s', async (_, setUp) => {
    setUp()
    render(<FantasySection />)
    await pass(5000)
    expect(fetch).not.toHaveBeenCalled()
  })
})
