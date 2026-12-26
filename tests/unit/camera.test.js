import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// The scene without a GPU: counts how often it's drawn.
const drawings = vi.hoisted(() => ({ count: 0 }))
vi.mock('three', async original => ({
  ...await original(),
  WebGLRenderer: class {
    shadowMap = {}
    setSize() {}
    dispose() {}
    render() { drawings.count += 1 }
  },
}))
vi.mock('../../src/studio/art', () => ({ paint: () => document.createElement('canvas') }))
vi.mock('../../src/studio/shelfModels', () => ({ loadKeepsake: () => new Promise(() => {}) }))

import { mountRoom } from '../../src/studio/camera'

const frames = async count => {
  for (let i = 0; i < count; i += 1) await new Promise(resolve => requestAnimationFrame(resolve))
}
const during = async act => {
  const before = drawings.count
  await act()
  return drawings.count - before
}

let room, posters
beforeEach(async () => {
  const pen = new Proxy({}, { get: (_, key) => key === 'measureText' ? () => ({ width: 0 }) : () => pen, set: () => true })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen)
  posters = []
  vi.stubGlobal('Image', class { constructor() { posters.push(this) } })
  const view = document.createElement('div')
  view.className = 'model-view'
  view.append(document.createElement('canvas'))
  document.body.append(view)
  room = mountRoom(view.firstChild, 'winter', [false, 'clear', false])
  await frames(3)
})
afterEach(() => {
  room.dispose()
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

it('draws once for everything a page sets as it shows the room again', async () => {
  room.detach()
  room.reset('home')
  expect(await during(() => room.attach()), 'in the same frame as the page').toBe(1)
  expect(await during(async () => {
    room.focus('home')
    room.mac('idle', true)
    room.draft(document.createElement('img'))
    room.draft(document.createElement('img'), document.createElement('img'))
    await frames(5)
  })).toBe(1)
})

it('draws once for posters that arrive together', async () => {
  const waiting = posters.filter(poster => poster.crossOrigin)
  expect(waiting.length).toBeGreaterThan(1)
  expect(await during(async () => {
    for (const poster of waiting) poster.onload()
    await frames(3)
  })).toBe(1)
})

it('draws nothing for a page that has left, and a new theme at once', async () => {
  expect(await during(() => room.light(true, 'clear', false))).toBe(1)
  expect(await during(async () => {
    room.project()
    room.draft(document.createElement('img'))
    room.detach()
    await frames(3)
  })).toBe(0)
})

it('still flies to another view, and leaves the drawing to the flight', async () => {
  const drawn = await during(async () => {
    room.focus('desk')
    await frames(3)
    const before = drawings.count
    room.draft(document.createElement('img'))
    await frames(1)
    expect(drawings.count - before).toBe(1)
  })
  expect(drawn).toBeGreaterThan(2)
})
