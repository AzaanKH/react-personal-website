import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Box3, Raycaster, Vector3 } from 'three'
import { buildRoom } from '../../src/studio/model'
import { disposeMeshes } from '../../src/studio/shelfArt'
import { OBJECTS } from '../../src/data/room'

vi.mock('../../src/studio/art', () => ({ paint: () => document.createElement('canvas') }))

// The projects' screens draw themselves (projectDemos.js), and jsdom has no canvas.
beforeEach(() => {
  const pen = new Proxy({}, { get: (_, key) => key === 'measureText' ? () => ({ width: 0 }) : () => pen, set: () => true })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen)
})
afterEach(() => vi.restoreAllMocks())

it('leaves space under the windowsill for everything on the shelf, even when lifted', () => {
  const { scene, shelf, left, lift } = buildRoom('winter')
  try {
    scene.updateMatrixWorld()
    // Look straight up from the bookcase. The sill belongs to the wall,
    // so skip the shelf itself when finding its underside.
    const up = new Raycaster(new Vector3(shelf.position.x, 2.24, shelf.position.z), new Vector3(0, 1, 0))
    const [sill] = up.intersectObjects(left.children, false)
    for (const id of ['minion-duo', 'minions']) {
      lift(id, 1)
      const top = new Box3().setFromObject(shelf, true).max.y
      expect(sill.point.y - top).toBeGreaterThan(.1)
    }
  } finally {
    disposeMeshes(scene)
  }
})

it('lifts the selected mesh out of its actual shelf or cabinet and puts it back', () => {
  const { scene, lift } = buildRoom('winter')
  try {
    for (const item of OBJECTS) {
      const prop = scene.getObjectByName(item.id)
      expect(prop.children.length, item.id).toBeGreaterThan(0)
      expect(lift(item.id, .5)).toBe(true)
      expect(prop.position.y).toBeGreaterThan(0)
      expect(item.wall === 'screen' && !item.gear ? prop.position.x : prop.position.z).toBeGreaterThan(0)
      expect(lift(null, 1)).toBe(false)
      expect(prop.position.length()).toBe(0)
    }
  } finally {
    disposeMeshes(scene)
  }
})
