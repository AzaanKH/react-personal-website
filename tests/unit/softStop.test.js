import { expect, it } from 'vitest'
import { resist, unresist } from '../../src/studio/softStop'

const range = [-.6, .88, .3]

it('follows the finger inside the limits, then less and less, and never past the give', () => {
  expect(resist(.4, ...range)).toBeCloseTo(.4)
  const [near, far, farthest] = [-.7, -.9, -50].map(value => resist(value, ...range))
  expect(near).toBeLessThan(-.6)
  expect(near).toBeGreaterThan(-.7)
  expect(near - far).toBeLessThan(.2 * .55)
  expect(farthest).toBeLessThan(far)
  expect(farthest).toBeGreaterThan(-.9)
})

it('carries on from where a finger catches the view', () => {
  for (const value of [-1.4, -.7, 0, .5, 1, 1.9]) expect(unresist(resist(value, ...range), ...range)).toBeCloseTo(value)
})
