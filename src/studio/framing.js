import { titles, keepsakes, onShelf } from './shelfLayout'
import { objectsOnWall } from '../data/room'
import { projects } from '../data/projects'

export const frame = { width: 11.36, height: 9.75 }

// Project the plinth and wall bounds onto the camera axes. Leave a little
// breathing room around the silhouette, including at the steepest tilt. `size` is the
// frame's, for a canvas of another shape, and `fill` and `tallFill` how much of its
// width and height to use.
export function overviewZoom(angle, pitch, size = frame, fill = .92, tallFill = .92) {
  const across = Math.abs(Math.cos(angle))
  const along = Math.abs(Math.sin(angle))
  const width = 8.55 * across + 6.67 * along
  const depth = 8.55 * along + 6.67 * across
  const height = 5.76 * Math.cos(pitch) + depth * Math.sin(pitch)
  return Math.min(size.width * fill / width, size.height * tallFill / height)
}

// Each project's screen: the middle of its picture, its size and how far it's turned. Two are
// the desk's monitors, two are on the wall above them, and NotchRouter's is the MacBook.
const DESK = { y: 2.52, z: -2.202, width: 1.888, height: 1.059 }
const WALL = { y: 3.94, z: -2.944, width: 1.5, height: .844, turn: 0 }
export const projectScreens = {
  'draft-assistant': { ...DESK, x: -2.706, turn: .29 },
  'devenv-mcp': { ...DESK, x: -.814, turn: -.29 },
  'start-sit': { ...WALL, x: -2.8 },
  paxos: { ...WALL, x: -1.16 },
  notchrouter: { x: -1.94, y: 1.87, z: -1.86, turn: .1 },
}
// The view, and the label, of a project's screen.
export const screenOf = ({ slug }) => 'screen-' + slug

// The gear used to be on the desk, and is still modelled there. Its place by the TV, as where
// it's from, where that point goes to, and its size there.
export const gearPlaces = {
  pc: { from: [-3.245, .05, -2.081], to: [3.79, .05, -1.38], scale: 1 },
  keyboard: { from: [-1.94, 1.508, -1.978], to: [1.34, 1.085, -2.1], scale: .88 },
  controller: { from: [-3.18, 1.54, -1.86], to: [2.6, 1.085, -2.1], scale: .9 },
  headset: { from: [-.32, 1.1, -.866], to: [.48, 2.1, -1.93], scale: 1 },
}

// The notebook on the ottoman: its middle, how far it's turned, and a page's width and depth.
export const NOTEBOOK = { x: 1.93, y: .722, z: 1.18, turn: .3, page: [.48, .64] }
const onOttoman = (x, y, z) => [
  NOTEBOOK.x + x * Math.cos(NOTEBOOK.turn) + z * Math.sin(NOTEBOOK.turn), NOTEBOOK.y + y,
  NOTEBOOK.z - x * Math.sin(NOTEBOOK.turn) + z * Math.cos(NOTEBOOK.turn),
]

// Frame each part of the collection independently of the furniture layout.
// The camera looks at x,y,z. Angles are in radians from the front (+Z).
export const views = {
  home: { angle: .616, pitch: .442, zoom: .935, x: 0, y: 2.29, z: 0 },
  window: { angle: 1.586, pitch: .045, zoom: 1.87, x: -3.9, y: 2.61, z: .02 },
  // All five of the projects' screens, then each one from straight in front.
  desk: { angle: .1, pitch: .16, zoom: 2.42, x: -1.76, y: 2.95, z: -2.4 },
  ...Object.fromEntries(projects.map(project => {
    const { x, y, z, turn, width } = projectScreens[project.slug]
    return [screenOf(project), width
      ? { angle: turn || .06, pitch: .05, zoom: frame.width * .85 / width, x, y, z }
      : { angle: turn, pitch: .3, zoom: 8.4, x, y, z }]
  })),
  // A little left of the TV's middle: further right, the wall ends.
  // Almost straight down on the open notebook.
  notebook: { angle: NOTEBOOK.turn, pitch: 1.17, zoom: 10.1, x: NOTEBOOK.x, y: NOTEBOOK.y, z: NOTEBOOK.z + .015 },
  screen: { angle: .075, pitch: .128, zoom: 2.6, x: 2.14, y: 1.78, z: -2.51 },
  shelf: { angle: 1.49, pitch: .14, zoom: 2.38, x: -3.65, y: 1.62, z: .96 },
}

// Eye positions in the same room. Span is the desired width at the focus
// distance, with enough vertical space for landscape screens too. `left` and `right` are how
// far the head turns. The wall right of the TV is bare, so the views near it stop sooner.
export const insideViews = {
  home:   { eye: [1.22, 3.06, 2.91], angle: .475, pitch: .19, distance: 5.35, span: 10.5, height: 5.9, left: .88, right: .6 },
  shelf:  { eye: [-.3, 2.11, 1.18], angle: 1.5, pitch: .12, distance: 2.94, span: 5.1, height: 3.55, left: .88, right: .88 },
  desk:   { eye: [-1.25, 2.65, 1.75], angle: .14, pitch: .335, distance: 3.93, span: 5.85, height: 4.1, left: .88, right: .88 },
  screen: { eye: [1.81, 2.5, .96], angle: -.15, pitch: .228, distance: 3.5, span: 5.18, height: 4.12, left: .88, right: .2 },
  notebook: { eye: [2.12, 2.07, 1.8], angle: .3, pitch: 1.14, distance: 1.48, span: 1.35, height: 1.05, left: .5, right: .5 },
  window: { eye: [-.48, 3.12, .63], angle: 1.39, pitch: -.204, distance: 3.53, span: 6.09, height: 3.62, left: .88, right: .88 },
}

export function objectPositions() {
  const points = {
    screen: [2.33,2.25,-2.47],
    watch: [2.33,1.61,-2.47],
    window: [-3.74,4.26,.66],
    shelf: [-3.24,1.28,.95],
    // On the desk's front edge, clear of the screens, which can be pressed too.
    desk: [-1.15,1.35,-1.2],
    keyboard: [-1.94,1.62,-1.98],
    controller: [-3.18,1.67,-1.81],
    headset: [-.11,1.064,-.799],
    pc: [-3.245,.74,-1.463],
    notebook: [1.91,1.22,1.18],
    'page-about': onOttoman(-.27, .03, .39),
    'page-blog': onOttoman(.27, .03, .39),
    books: onShelf(-1.45, 2.04, .4),
    favorites: onShelf(0, .095, .4),
    consoles: [2.33,.43,-2.11],
  }
  for (const [id, { from, to, scale }] of Object.entries(gearPlaces)) points[id] = points[id].map((value, i) => to[i] + (value - from[i]) * scale)
  // Under each screen, so the label leaves the picture clear.
  for (const project of projects) {
    const { x, y, z, height = .7 } = projectScreens[project.slug]
    points[screenOf(project)] = [x, y - height / 2 + .02, z + .1]
  }
  for (const { id, x, y } of keepsakes) points[id] = onShelf(x, y, .35)
  for (const { item, x, y } of titles) points[item.id] = onShelf(x, y, .322)
  objectsOnWall('screen').forEach(({ id }, i) => {
    points[id] = [.83+i*.5,.43,-2.11]
  })
  return points
}
