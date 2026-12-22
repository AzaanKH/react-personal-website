// How much time an animation in the 3D room should play for each frame it draws.
//
// One long gap is a stalled main thread (a collection mounting beside the room), not time
// the viewer saw, so it counts as `most` and the move doesn't jump. Long gaps in a row are
// a machine that draws slowly, such as one without a GPU: those count in full, so the move
// takes as long as it should with fewer frames, not many times longer.
const LONG = 50

export function createPace(most) {
  let last = 0
  let late = false
  return {
    // Milliseconds to play for the frame drawn at `now`.
    next(now) {
      const gap = last ? now - last : 16
      const played = gap < LONG || late ? Math.min(gap, 500) : Math.min(gap, most)
      late = gap >= LONG
      last = now
      return played
    },
    stop() {
      last = 0
      late = false
    },
  }
}
