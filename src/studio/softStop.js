// Turning your head inside the room ends softly, like the end of a scroll on a phone: past
// the limit the view follows the finger less and less, and by `give` radians at the very most.
const PULL = .55

// Where the view goes for a drag that asks for `value`.
export function resist(value, min, max, give) {
  const limit = Math.min(max, Math.max(min, value))
  const over = Math.abs(value - limit)
  return limit + Math.sign(value - limit) * give * (1 - 1 / (over * PULL / give + 1))
}

// The drag that would have put the view at `value`: a finger that catches the view on its way
// back carries on from there without a jump.
export function unresist(value, min, max, give) {
  const limit = Math.min(max, Math.max(min, value))
  const over = Math.min(Math.abs(value - limit), give * .99)
  return limit + Math.sign(value - limit) * give / PULL * over / (give - over)
}
