import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// The scene without a GPU: counts how often it's drawn, and keeps it to look at.
const drawings = vi.hoisted(() => ({ count: 0, scene: null, camera: null, drawn() {} }))
vi.mock('three', async original => ({
  ...await original(),
  WebGLRenderer: class {
    shadowMap = {}
    extensions = { has: () => true }
    getContext() { return { getInternalformatParameter: () => [4] } }
    setSize() {}
    setRenderTarget() {}
    getDrawingBufferSize(size) { return size.set(800, 600) }
    dispose() {}
    render(scene, camera) {
      drawings.count += 1
      drawings.drawn()
      drawings.scene = scene
      drawings.camera = camera
    }
  },
}))
vi.mock('../../src/studio/art', () => ({ paint: () => document.createElement('canvas') }))
vi.mock('../../src/studio/shelfModels', () => ({ loadKeepsake: () => new Promise(() => {}) }))

import { getProject } from '../../src/data/projects'
import { mountRoom } from '../../src/studio/camera'

const frames = async count => {
  for (let i = 0; i < count; i += 1) await new Promise(resolve => requestAnimationFrame(resolve))
}
const during = async act => {
  const before = drawings.count
  await act()
  return drawings.count - before
}

let room, posters, words
beforeEach(async () => {
  words = []
  const pen = new Proxy({}, {
    get: (_, key) => key === 'measureText' ? () => ({ width: 0 }) : key === 'fillText' ? text => { words.push(text) } : () => pen,
    set: () => true,
  })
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
    room.demo()
    room.light(false, 'clear', false)
    await frames(5)
  })).toBe(1)
})

it('never tips over looking down at the notebook from inside', async () => {
  const canvas = document.querySelector('canvas')
  Object.assign(canvas, { setPointerCapture() {}, hasPointerCapture: () => true })
  room.focus('notebook', true, true)
  // The camera's right, across the page: it turns round if the view goes past straight down.
  const right = () => drawings.camera.matrixWorld.elements[0]
  drawings.camera.updateMatrixWorld()
  expect(right()).toBeGreaterThan(.9)
  room.start({ isPrimary: true, button: 0, pointerId: 1, clientX: 100, clientY: 600 })
  for (const clientY of [500, 300, 0, -2000]) {
    room.drag({ pointerId: 1, clientX: 100, clientY })
    drawings.camera.updateMatrixWorld()
    expect(right(), `Dragged to ${clientY}`).toBeGreaterThan(.9)
  }
})

it('opens the notebook over some frames, or at once, and rests after', async () => {
  const cover = () => {
    const turned = []
    drawings.scene.traverse(({ rotation, children }) => { if (children.length && rotation.z > 0 && rotation.z < Math.PI) turned.push(rotation.z) })
    return turned.length
  }
  room.read('about')
  await frames(5)
  expect(cover()).toBe(1)
  room.read('blog', true)
  await frames(3)
  expect(cover()).toBe(0)
  expect(await during(() => frames(5))).toBe(0)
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
    room.demo()
    room.detach()
    await frames(3)
  })).toBe(0)
})

for (const [when, leave] of [
  ['going back down', async () => {
    room.lift(null)
    await frames(1)
  }],
  ['still up', () => {}],
]) {
  it(`puts a shelf item back for the next page if it was ${when}`, async () => {
    const book = drawings.scene.getObjectByName('ddia')
    room.lift('ddia')
    await frames(12)
    await leave()
    expect(book.position.length(), 'as the page leaves').toBeGreaterThan(.02)
    room.detach()
    room.reset('home')
    room.attach()
    expect(book.position.length(), 'in the next page’s first frame').toBe(0)
    room.focus('home')
    await frames(5)
    expect(book.position.length()).toBe(0)
  })
}

it('finishes putting a shelf item back when the view is chosen again', async () => {
  const book = drawings.scene.getObjectByName('ddia')
  room.lift('ddia')
  await frames(12)
  room.lift(null)
  room.focus('home')
  await vi.waitFor(() => expect(book.position.length()).toBe(0))
})

it('draws a change in full over moving scenery, without taking the machine for a slow one', async () => {
  // Frames and time by hand: each picture drawn takes `cost` milliseconds.
  let time = 1000
  let cost = 0
  let last = 0
  const waiting = new Map()
  vi.spyOn(performance, 'now').mockImplementation(() => time)
  vi.stubGlobal('requestAnimationFrame', callback => {
    waiting.set(last += 1, callback)
    return last
  })
  vi.stubGlobal('cancelAnimationFrame', id => waiting.delete(id))
  vi.stubGlobal('IntersectionObserver', class {
    constructor(report) { this.report = report }
    observe() { this.report([{ isIntersecting: true }]) }
    disconnect() {}
  })
  const frame = () => {
    time += 16
    const now = time
    for (const id of [...waiting.keys()]) {
      const callback = waiting.get(id)
      waiting.delete(id)
      callback?.(now)
    }
  }
  const nextDrawing = async () => {
    for (let i = 0; i < 20; i += 1) {
      const drawn = await during(frame)
      if (drawn) return drawn
    }
    return 0
  }
  drawings.drawn = () => { time += cost }
  const canvas = document.createElement('canvas')
  document.querySelector('.model-view').append(canvas)
  const anime = mountRoom(canvas, 'winter', [false, 'clear', false], 'home', 'anime')
  const slow = vi.fn()
  try {
    anime.animate(true)
    anime.watch(slow)
    for (let i = 0; i < 100; i += 1) frame() // until the look has arrived
    for (let i = 0; i < 5; i += 1) {
      expect(await nextDrawing(), 'the scenery alone').toBe(1)
      cost = 40
      anime.demo()
      expect(await during(frame), 'the room, its lines, and both combined').toBe(3)
      cost = 0
    }
    expect(slow).not.toHaveBeenCalledWith(true)
    // A machine that really is slow still stops.
    cost = 100
    for (let i = 0; i < 40; i += 1) frame()
    expect(slow).toHaveBeenLastCalledWith(true)
  } finally {
    drawings.drawn = () => {}
    anime.dispose()
  }
})

it('still flies to another view, and leaves the drawing to the flight', async () => {
  const drawn = await during(async () => {
    room.focus('desk')
    await frames(3)
    const before = drawings.count
    room.demo()
    await frames(1)
    expect(drawings.count - before).toBe(1)
  })
  expect(drawn).toBeGreaterThan(2)
})

it.each([
  ['pointed at', () => { room.point('draft-assistant') }],
  ['opened', () => { room.demo(getProject('draft-assistant'), true) }],
])('loads the Draft Assistant’s full screenshots once it’s %s, and a small picture until then', async (_, act) => {
  const asked = () => posters.map(({ src }) => src).filter(src => src?.includes('/fantasy-draft-assistant/')).map(src => src.split('/').pop())
  await expect.poll(asked, { timeout: 4000 }).toEqual(['assistant-compare-top-two.webp'])
  act()
  expect(asked().slice(1)).toEqual(['assistant.webp', 'assistant-compare.webp'])
  // Each picture is shared between rooms, so let the next one ask again.
  for (const picture of posters) if (picture.src?.includes('/fantasy-draft-assistant/')) picture.onerror()
})

it('starts NotchRouter’s demo over on Replay', async () => {
  const project = { slug: 'notchrouter' }
  await room.demo(project, false)
  expect(words.at(-1)).toBe('Open session')
  words.length = 0
  await room.demo(project, true)
  expect(words, 'the notch is waiting again').toContain('Review')
  expect(words).not.toContain('Open session')
})

it('raises the MacBook’s lid on the way from a monitor to NotchRouter', async () => {
  const lid = () => -drawings.scene.getObjectByName('notchrouter').rotation.x
  await room.demo({ slug: 'devenv-mcp' }, false)
  expect(lid()).toBe(0)
  room.demo() // as the page does between two projects
  const playing = room.demo({ slug: 'notchrouter' }, true)
  expect(lid()).toBe(0)
  await playing
  await expect.poll(lid, { timeout: 4000 }).toBeGreaterThan(1.8)
})
