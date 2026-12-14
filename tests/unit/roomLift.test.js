import { expect, it, vi } from 'vitest'
import { buildRoom } from '../../src/studio/model'
import { disposeMeshes } from '../../src/studio/shelfArt'
import { OBJECTS } from '../../src/data/room'

vi.mock('../../src/studio/art', () => ({ paint: () => document.createElement('canvas') }))

it('lifts the selected mesh out of its actual shelf, cabinet or desk and puts it back', () => {
  const { scene, lift } = buildRoom('winter')
  try {
    for (const item of OBJECTS) {
      const prop = scene.getObjectByName(item.id)
      expect(prop.children.length, item.id).toBeGreaterThan(0)
      expect(lift(item.id, .5)).toBe(true)
      expect(prop.position.y).toBeGreaterThan(0)
      expect(item.wall === 'screen' ? prop.position.x : prop.position.z).toBeGreaterThan(0)
      expect(lift(null, 1)).toBe(false)
      expect(prop.position.length()).toBe(0)
    }
  } finally {
    disposeMeshes(scene)
  }
})
