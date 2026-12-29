import { describe, expect, it } from 'vitest'
import { placeLabels } from '../../src/studio/labels'

const label = (x, y, halfWidth = 32) => ({ x, y, halfWidth })
const clear = (labels, places) => places.every((a, i) => !a || places.every((b, j) => !b || i === j
  || Math.abs(a[1] - b[1]) >= 44 || Math.abs(a[0] - b[0]) >= labels[i].halfWidth + labels[j].halfWidth - 0.1))

describe('the map’s labels', () => {
  it('stay where they are when they fit, and inside the canvas', () => {
    expect(placeLabels([label(100, 100), label(300, 100), label(5, 3)], 400, 340)).toEqual([[100, 100], [300, 100], [32, 22]])
  })

  it('move clear of an earlier one that just overlaps, or are left out', () => {
    expect(placeLabels([label(100, 100), label(150, 100)], 400, 340)).toEqual([[100, 100], [164, 100]])
    expect(placeLabels([label(100, 100), label(102, 101)], 400, 340)).toEqual([[100, 100], null])
  })

  it('uses the margins of a landscape phone to keep the notebook on the map', () => {
    const labels = [label(101, 68, 44), label(142, 90, 25), label(64, 99), label(61, 64, 38), label(113, 116, 31)]
    const places = placeLabels(labels, 205, 176, 25)
    expect(places).not.toContain(null)
    expect(clear(labels, places)).toBe(true)
  })

  it('keeps all five on a wide map, as in the blueprint', () => {
    const labels = [label(377, 288, 52), label(548, 323, 56), label(246, 355, 36), label(200, 176, 42), label(437, 310, 60)]
    const places = placeLabels(labels, 745, 612)
    expect(places).not.toContain(null)
    expect(clear(labels, places)).toBe(true)
  })

  it('finds the one order that fits all five, in a short window with the room turned', () => {
    const labels = [label(431, 217, 52), label(449, 282, 56), label(364, 228, 36), label(390, 85, 42), label(350, 226, 60)]
    const places = placeLabels(labels, 795, 454)
    expect(places).not.toContain(null)
    expect(clear(labels, places)).toBe(true)
  })

  it('make room for the last one on a small map', () => {
    // Window has nowhere to go at the left edge, but Desk can move right.
    const labels = [label(150, 90, 24), label(45, 95), label(85, 45, 30), label(36, 45, 36)]
    const places = placeLabels(labels, 190, 163)
    expect(places).not.toContain(null)
    expect(clear(labels, places)).toBe(true)
  })
})
