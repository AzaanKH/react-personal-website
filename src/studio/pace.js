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

// Whether this machine can keep the scenery moving at rest. Without a GPU one frame can take
// a third of a second, and the page answers nothing meanwhile. A frame drawn slowly enough to
// leave the page free would be a slideshow, so after three slow ones in a row it's tired and
// the scenery stays still. One slow frame is a stall, or a tab coming back.
//
// Drawing ends some time after the call that asks for it, so each is timed to the second
// frame after it. That's 67 ms on a phone saving power, which draws 30 a second. At 100 ms
// the anime look already kept the page busy 90% of the time.
const SLOW = 75

// `tell(true)` when it tires, and `tell(false)` once a frame is quick enough again.
export function createStamina(tell) {
  let drawn = 0
  let frames = 0
  let slow = 0
  let resting = false
  function say(value) {
    if (value !== resting) tell?.(resting = value)
  }
  return {
    get resting() { return resting },
    // Called every frame. Whether the last drawing is still being timed.
    timing(now) {
      if (!drawn) return false
      frames += 1
      if (frames < 2) return true
      slow = now - drawn > SLOW ? slow + 1 : 0
      drawn = 0
      if (!slow) say(false)
      return false
    },
    drew(now) {
      drawn = now
      frames = 0
    },
    // Something else drew too, so the time says nothing, and the slow ones aren't in a row.
    // A tired machine stays one slow frame from stopping again.
    forget() {
      drawn = 0
      slow = resting ? 2 : 0
    },
    // Another look, or another page: what was slow may not be any more.
    reset() {
      drawn = slow = 0
      say(false)
    },
    // Said once. After a rest, one more slow frame is enough.
    tired() {
      if (slow < 3) return false
      slow = 2
      say(true)
      return true
    },
  }
}

// One frame of whatever comes forward as it's pointed at, from 0 to 1 and back.
export const approach = (amount, goal, dt) => (Math.abs(goal - amount) < .01 ? goal
  : amount + (goal - amount) * (1 - Math.exp(-dt / .07)))
