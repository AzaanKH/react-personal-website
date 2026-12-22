import { expect, test } from 'vitest'
import { createPace } from '../../src/studio/pace'

const play = (pace, times) => times.map(now => pace.next(now))

test('frames at full speed play the time that passed', () => {
  expect(play(createPace(16), [1000, 1016, 1033])).toEqual([16, 16, 17])
})

test('one stall counts as a single frame, so the move does not jump', () => {
  expect(play(createPace(16), [1000, 1016, 1416, 1432])).toEqual([16, 16, 16, 16])
})

test('a stall of a few frames still starts gently', () => {
  // An iPhone Simulator's first frames of a flight. Counted in full they were most of the way.
  expect(play(createPace(16), [1000, 1130, 1260, 1276])).toEqual([16, 16, 32, 16])
})

test('a machine that draws slowly works up to real time', () => {
  expect(play(createPace(16), [1000, 1400, 1800, 2200, 2600, 3000, 3400, 3800])).toEqual([16, 16, 32, 64, 128, 256, 400, 400])
})

test('stopping forgets the last frame and that it was slow', () => {
  const pace = createPace(16)
  play(pace, [1000, 1400, 1800, 2200])
  pace.stop()
  expect(play(pace, [9000, 9400])).toEqual([16, 16])
})
