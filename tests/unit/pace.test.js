import { expect, test } from 'vitest'
import { createPace } from '../../src/studio/pace'

const play = (pace, times) => times.map(now => pace.next(now))

test('frames at full speed play the time that passed', () => {
  expect(play(createPace(16), [1000, 1016, 1033])).toEqual([16, 16, 17])
})

test('one stall counts as a single frame, so the move does not jump', () => {
  expect(play(createPace(16), [1000, 1016, 1416, 1432])).toEqual([16, 16, 16, 16])
})

test('a machine that draws slowly keeps to real time', () => {
  expect(play(createPace(16), [1000, 1400, 1800, 2200])).toEqual([16, 16, 400, 400])
})

test('stopping forgets the last frame and that it was slow', () => {
  const pace = createPace(16)
  play(pace, [1000, 1400, 1800])
  pace.stop()
  expect(play(pace, [9000, 9400])).toEqual([16, 16])
})
