import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openFacts, projects } from '../../src/data/projects'
import { draftDemo } from '../../src/studio/draftDemo'
import { projectDemo } from '../../src/studio/projectDemos'

// The real demos on a pretend canvas that writes down what it's told to draw.
let calls
beforeEach(() => {
  calls = []
  const ctx = new Proxy({}, {
    get: (target, key) => target[key] ?? ((...args) => { calls.push([key, ...args]) }),
    set: (target, key, value) => {
      calls.push([key, value])
      target[key] = value
      return true
    },
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
})
afterEach(() => vi.restoreAllMocks())

const picture = { naturalWidth: 2000, naturalHeight: 1250 }
const texture = () => ({ image: picture, dispose() {} })
const screenFor = ({ slug, featured }) => featured?.screens ? draftDemo(texture(), picture, picture) : projectDemo(texture(), slug)
// NotchRouter plays on the MacBook (studio/macbook.js) instead.
const onMonitor = projects.filter(project => openFacts(project).view !== 'laptop')

// Everything drawn since the screen was last covered.
function lastFrame(run) {
  calls.length = 0
  run()
  return calls.slice()
}

describe.each(onMonitor.map(project => [project.slug, project]))('the demo for %s', (_, project) => {
  it('plays once, for under five seconds, and stops on the frame a link opens on', () => {
    const played = screenFor(project)
    played.start?.()
    played.play(true)
    let frames = 0
    let last
    const looks = new Set()
    for (let going = true; going; frames++) {
      last = lastFrame(() => { going = played.step(1 / 60) })
      looks.add(JSON.stringify(last))
      expect(frames).toBeLessThan(5 * 60)
    }
    expect(looks.size).toBeGreaterThan(20)
    expect(played.step(1)).toBe(false)

    const ended = screenFor(project)
    const words = drawn => JSON.stringify(drawn.filter(([name]) => name === 'fillText' || name === 'drawImage'))
    const final = lastFrame(() => ended.end())
    expect(words(last)).toContain(words(final).slice(1, -1))
    expect(ended.step(1)).toBe(false)
  })
})
