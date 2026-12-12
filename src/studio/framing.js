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
  window: { angle: 1.586, pitch: .1, zoom: 1.73, x: -3.9, y: 3.8, z: .02 },
  desk: { angle: .06, pitch: .39, zoom: 2.35, x: -1.76, y: 1.67, z: -2.02 },
  screen: { angle: .075, pitch: .128, zoom: 2.42, x: 2.33, y: 1.78, z: -2.51 },
  shelf: { angle: 1.49, pitch: .14, zoom: 2.41, x: -3.65, y: 1.34, z: .96 },
}

export function objectPositions() {
  const points = {
    screen: [2.33,2.25,-2.47],
    window: [-3.74,3.88,.05],
    shelf: [-3.24,1.28,.95],
    desk: [-1.76,2.18,-2.05],
    keyboard: [-1.94,1.62,-1.98],
    controller: [-3.18,1.67,-1.81],
    pc: [-3.245,.74,-1.463],
    notchrouter: [-.8,2.55,-2.18],
    projects: [-2.03,2.12,-2.38],
    helmet: [-3.22,.63,-.51],
    cap: [-3.25,1.44,-.6],
    reading: [1.91,.86,1.18],
  }
  const shelf = objectsOnWall('shelf')
  shelf.filter(item => item.book).forEach(({ id }, i) => {
    points[id] = [-3.34,1.45,2-i*.209]
  })
  shelf.filter(item => item.source).forEach(({ id }, i) => {
    points[id] = [-3.34,1.53,.825-i*.139]
  })
  objectsOnWall('screen').forEach(({ id }, i) => {
    points[id] = [.83+i*.5,.43,-2.11]
  })
  return points
}
