import { objectsOnWall } from '../data/room'

// Shelf-local coordinates. The front of the bookcase faces +X in the room.
export const shelfOrigin = [-3.66, 0, .96]
export const onShelf = (x, y, z) => [shelfOrigin[0] + z, y, shelfOrigin[2] - x]

const items = objectsOnWall('shelf')
const books = items.filter(item => item.book)
const cases = items.filter(item => item.source)
const pitch = 1.8 / books.length

export const titles = [
  ...books.map((item, i) => ({
    item, x: -1.9 + (i + .5) * pitch, y: 1.56, width: pitch - .016, height: .97,
  })),
  ...cases.map((item, i) => ({
    item, x: -1.68 + i * .474 + (i >= 3 ? .05 : 0), y: .55, width: .444, height: .731,
  })),
]

export const plushSets = [
  { id: 'minion-duo', x: -.72, scale: .54, width: 1.28, height: .74 },
  { id: 'minions', x: .8, scale: .51, width: 1.52, height: .74 },
].map(set => ({ ...set, y: 2.24 + set.height / 2 }))

export const keepsakes = [
  ...plushSets,
  { id: 'cap', x: .53, y: 1.38, angle: .29, size: .88, width: .78, height: .64 },
  { id: 'helmet', x: 1.47, y: 1.57, angle: -.17, size: .98, width: .85, height: .98 },
]
