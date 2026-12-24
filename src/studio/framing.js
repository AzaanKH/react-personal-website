import { titles, keepsakes, onShelf } from './shelfLayout'
import { objectsOnWall } from '../data/room'

export const frame = { width: 11.36, height: 9.75 }

// Project the plinth and wall bounds onto the camera axes. Leave a little
// breathing room around the silhouette, including at the steepest tilt.
export function overviewZoom(angle, pitch) {
  const across = Math.abs(Math.cos(angle))
  const along = Math.abs(Math.sin(angle))
  const width = 8.55 * across + 6.67 * along
  const depth = 8.55 * along + 6.67 * across
  const height = 5.76 * Math.cos(pitch) + depth * Math.sin(pitch)
  return Math.min(frame.width * .92 / width, frame.height * .92 / height)
}

// Frame each part of the collection independently of the furniture layout.
// The camera looks at x,y,z. Angles are in radians from the front (+Z).
export const views = {
  home: { angle: .616, pitch: .442, zoom: .935, x: 0, y: 2.29, z: 0 },
  window: { angle: 1.586, pitch: .045, zoom: 1.87, x: -3.9, y: 2.61, z: .02 },
  desk: { angle: .06, pitch: .39, zoom: 2.35, x: -1.76, y: 1.88, z: -2.02 },
  // Home's two projects: straight on to the left monitor (`fitted`: pulled back until it fits
  // the window's width, since on a phone the canvas is wider), and the MacBook's screen edge to edge.
  monitor: { angle: .29, pitch: .05, zoom: 4.9, x: -2.72, y: 2.5, z: -2.25, fitted: 1 },
  laptop: { angle: 0, pitch: .31, zoom: 12.4, x: -1.94, y: 1.86, z: -1.82 },
  // The Room's NotchRouter: the whole MacBook.
  macbook: { angle: .16, pitch: .3, zoom: 8.4, x: -1.94, y: 1.87, z: -1.86 },
  // A little left of the TV's middle: further right, the wall ends.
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
  window: { eye: [-.48, 3.12, .63], angle: 1.39, pitch: -.204, distance: 3.53, span: 6.09, height: 3.62, left: .88, right: .88 },
}

export function objectPositions() {
  const points = {
    screen: [2.33,2.25,-2.47],
    watch: [2.33,1.61,-2.47],
    window: [-3.74,4.26,.66],
    shelf: [-3.24,1.28,.95],
    desk: [-1.76,2.18,-2.05],
    keyboard: [-1.94,1.62,-1.98],
    controller: [-3.18,1.67,-1.81],
    headset: [-.11,1.064,-.799],
    pc: [-3.245,.74,-1.463],
    projects: [-2.03,3.12,-2.38],
    laptop: [-1.94,1.86,-1.8],
    monitor: [-2.72,2.62,-2.25],
    reading: [1.91,.86,1.18],
    books: onShelf(-1.45, 2.04, .4),
    games: onShelf(.74, .095, .4),
    movies: onShelf(-1.2, .095, .4),
    consoles: [2.33,.43,-2.11],
  }
  for (const { id, x, y } of keepsakes) points[id] = onShelf(x, y, .35)
  for (const { item, x, y } of titles) points[item.id] = onShelf(x, y, .322)
  objectsOnWall('screen').forEach(({ id }, i) => {
    points[id] = [.83+i*.5,.43,-2.11]
  })
  return points
}
