// How much time an animation in the 3D room should play for each frame it draws.
//
// One long gap is a stalled main thread (a flight's first frames on a phone, a collection
// mounting beside the room), not time the viewer saw, so it counts as `most` and the move
// doesn't jump. Long gaps in a row are a machine that draws slowly, such as one without a
// GPU, where counting each as `most` made a flight take half a minute. The allowance doubles
// with each one, so that machine soon keeps real time and a stall of a few frames still
// starts gently.
const LONG = 50

export function createPace(most) {
  let last = 0
  let allowed = most
  return {
    // Milliseconds to play for the frame drawn at `now`.
    next(now) {
      const gap = last ? now - last : 16
      last = now
      if (gap < LONG) {
        allowed = most
        return gap
      }
      const played = Math.min(gap, allowed)
      allowed = Math.min(allowed * 2, 500)
      return played
    },
    stop() {
      last = 0
      allowed = most
    },
  }
}
