import { expect, test } from 'vitest'
import { createPace, createStamina } from '../../src/studio/pace'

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

// Draws at rest, with the second frame after each drawing coming that many ms later.
// Returns how many it drew before it tired.
const last = (stamina, times) => {
  let now = 1000
  for (const [i, ms] of times.entries()) {
    stamina.drew(now)
    stamina.timing(now + ms / 2)
    stamina.timing(now += ms)
    if (stamina.tired()) return i + 1
  }
}

test('scenery keeps moving on a phone that draws 30 frames a second to save power', () => {
  expect(last(createStamina(), Array(50).fill(67))).toBeUndefined()
})

test('a stall, or a tab coming back, does not stop the scenery', () => {
  expect(last(createStamina(), [33, 400, 33, 60_000, 700, 33])).toBeUndefined()
})

test('a machine too slow for the scenery stops it, and tries one frame after each rest', () => {
  const told = []
  const stamina = createStamina(resting => told.push(resting))
  expect(last(stamina, Array(9).fill(84))).toBe(3)
  expect(last(stamina, Array(9).fill(400))).toBe(1)
  expect(told).toEqual([true])
  expect(last(stamina, [33, 400, 400, 33])).toBeUndefined()
  expect(told).toEqual([true, false])
})

test('slow frames with something else drawn between them are not in a row', () => {
  const stamina = createStamina()
  expect(last(stamina, [400, 400])).toBeUndefined()
  stamina.forget()
  expect(last(stamina, [400, 400])).toBeUndefined()
})

test('another look or page starts the count again, tired or not', () => {
  const told = []
  const stamina = createStamina(resting => told.push(resting))
  expect(last(stamina, Array(9).fill(400))).toBe(3)
  stamina.reset()
  expect(told).toEqual([true, false])
  expect(last(stamina, Array(9).fill(400))).toBe(3)
})
