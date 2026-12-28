import * as T from 'three'
import { projectScreens as places } from './framing'
import { draftDemo } from './draftDemo'
import { projectDemo } from './projectDemos'
import { loadPicture } from './pictures'
import { openFacts, projects } from '../data/projects'

// How far the screen being pointed at comes forward. The MacBook's stays on its hinge.
const POP = .3

// The projects' screens: two monitors, two on the wall, and the MacBook's (macbook.js), which
// looks after its own picture. Each shows how its demo ends until its project is opened, then
// plays it (projectDemos.js, draftDemo.js).
export function createProjectScreens() {
  const screens = new Map()
  for (const { slug } of projects) {
    const holder = new T.Group()
    holder.name = 'screen-' + slug
    screens.set(slug, { slug, holder, place: places[slug], amount: 0 })
  }
  let lit = null
  let open = null

  // A picture `width` across, where framing.js says the screen is.
  function picture(slug) {
    const screen = screens.get(slug)
    const { x, y, z, turn, width, height } = screen.place
    const map = new T.CanvasTexture(document.createElement('canvas'))
    map.colorSpace = T.SRGBColorSpace
    const face = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map }))
    face.position.set(x, y, z)
    face.rotation.y = turn
    face.name = slug
    screen.map = map
    screen.face = face
    screen.demo = projectDemo(map, slug)
    screen.holder.add(face)
  }

  const [draft] = projects.filter(project => openFacts(project).screens)
  // The Draft Assistant's is two screenshots, for when it's opened. Until then a small picture
  // of how its demo ends, and before that, or if neither arrives, its name.
  async function loadResting() {
    const screen = screens.get(draft.slug)
    const picture = await loadPicture(openFacts(draft).resting)
    if (!picture || screen.pictures) return
    screen.demo = null
    screen.map.dispose()
    screen.map.image = picture
    screen.map.needsUpdate = true
  }
  async function loadDraft() {
    const screen = screens.get(draft.slug)
    if (screen.pictures) return true
    const [first, second] = await Promise.all(openFacts(draft).screens.map(loadPicture))
    if (!first || !second) return false
    if (!screen.pictures) {
      screen.pictures = true
      screen.demo = draftDemo(screen.map, first, second)
      if (open !== draft.slug) screen.demo.end()
    }
    return true
  }

  return {
    holders: Object.fromEntries([...screens].map(([slug, { holder }]) => [slug, holder])),
    picture,
    loadResting,
    loadDraft,
    faces: () => [...screens.values()].map(({ face }) => face).filter(Boolean),
    // Once the site's fonts are in, or the pictures are drawn in the ones that stood in.
    rest() {
      for (const { slug, demo } of screens.values()) if (slug !== open) demo?.end()
    },
    // The open project's screen: at its first frame, waiting for play(), or at its last.
    show(slug, waiting) {
      if (open && open !== slug) screens.get(open).demo?.end()
      open = slug
      const demo = screens.get(slug)?.demo
      if (waiting) demo?.start()
      else demo?.end()
    },
    play: () => screens.get(open)?.demo?.play(),
    point(slug) {
      lit = slug
      if (slug === draft.slug) loadDraft()
    },
    // One frame. False once everything has settled.
    step(dt, still) {
      let moving = Boolean(screens.get(open)?.demo?.step(dt))
      for (const screen of screens.values()) {
        const goal = screen.slug === lit && !still ? 1 : 0
        if (screen.amount === goal) continue
        const amount = Math.abs(goal - screen.amount) < .01 ? goal : screen.amount + (goal - screen.amount) * (1 - Math.exp(-dt / .07))
        const { turn } = screen.place
        screen.amount = amount
        screen.holder.position.set(Math.sin(turn) * amount * POP, amount * .03, Math.cos(turn) * amount * POP)
        moving = true
      }
      return moving
    },
  }
}
