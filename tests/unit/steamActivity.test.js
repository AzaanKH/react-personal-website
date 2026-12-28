import { expect, it } from 'vitest'
import { lastPlayedGame } from '../../src/lib/steamActivity'

const game = (name, at, appid = 1) => ({ appid, name, rtime_last_played: at && Date.parse(at) / 1000 })

it('takes the latest time, leaving out missing and unknown ones and apps that aren’t games', () => {
  const games = [
    game('Never', 0), game('Missing'), { ...game('Unknown'), rtime_last_played: 86400 },
    game('Older', '2026-06-01'), game('Latest', '2026-06-20'), game('Old', '2020-01-01'),
    game('Wallpaper Engine', '2026-07-01', 431960),
  ]
  expect(lastPlayedGame(games)).toMatchObject({ name: 'Latest', at: Date.parse('2026-06-20') })
  expect(lastPlayedGame(games.slice(0, 3))).toBeNull()
  expect(lastPlayedGame(undefined)).toBeNull()
})

it('prefers a game seen since, unless the library knows a later one', () => {
  const seen = { name: 'Seen', at: Date.parse('2026-06-25') }
  expect(lastPlayedGame([game('Older', '2026-06-20')], seen)).toBe(seen)
  expect(lastPlayedGame([game('Later', '2026-06-30')], seen).name).toBe('Later')
})
