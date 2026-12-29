// Where the map's labels go, so none covers another. Each is { x, y, halfWidth }, wanting to be
// at x, y on a canvas of `width` by `height`, and 44px tall to a finger. Returns one [x, y] per
// label, or null for one that has no room.
//
// A label that only just overlaps an earlier one moves clear of it, up, down or sideways,
// whichever is nearest (on a phone’s narrow map, Seattle sits against Projects). When the room is
// turned edge-on they'd have to go too far, so they're left out.
const TALL = 44

function arrange(labels, order, far, width, height, margin) {
  const places = labels.map(() => null)
  const placed = []
  for (const i of order) {
    const { halfWidth } = labels[i]
    const fits = ([x, y]) => x >= halfWidth - margin && x <= width - halfWidth + margin && y >= TALL / 2 && y <= height - TALL / 2
    const at = [
      Math.min(width - halfWidth + margin, Math.max(halfWidth - margin, labels[i].x)),
      Math.min(height - TALL / 2, Math.max(TALL / 2, labels[i].y)),
    ]
    const overlaps = ([x, y]) => placed.filter(p => p.halfWidth + halfWidth - Math.abs(p.x - x) > .01 && Math.abs(p.y - y) < TALL - .01)
    const away = ([x, y]) => Math.abs(x - at[0]) + Math.abs(y - at[1])
    const hits = overlaps(at)
    const spot = !hits.length ? at : hits.flatMap(p => [
      [at[0], p.y + TALL], [at[0], p.y - TALL], [p.x + p.halfWidth + halfWidth, at[1]], [p.x - p.halfWidth - halfWidth, at[1]],
    ]).filter(to => away(to) <= far && fits(to) && !overlaps(to).length).sort((a, b) => away(a) - away(b))[0]
    if (!spot) continue
    places[i] = spot
    placed.push({ x: spot[0], y: spot[1], halfWidth })
  }
  return places
}

const orders = list => (list.length < 2 ? [list]
  : list.flatMap((first, i) => orders(list.toSpliced(i, 1)).map(rest => [first, ...rest])))

export function placeLabels(labels, width, height, margin = 0) {
  const order = labels.map((_, i) => i)
  const usual = arrange(labels, order, 24, width, height, margin)
  // Placing the first label can leave the last one no room, on a phone or in the blueprint.
  // Try other orders and allow a longer move before leaving a label out.
  // The full set of five is the map's, whose labels are the only way to its areas.
  if (labels.length < 5 && width >= 280 || !usual.includes(null)) return usual
  const missing = places => places.filter(place => !place).length
  const best = [24, 44].flatMap(far => order.map(first => arrange(labels, [first, ...order.filter(i => i !== first)], far, width, height, margin)))
    .reduce((best, places) => (missing(places) < missing(best) ? places : best), usual)
  if (labels.length < 5 || !missing(best)) return best
  // Rarely, only one particular order fits all five.
  for (const next of orders(order)) {
    const places = arrange(labels, next, 44, width, height, margin)
    if (!missing(places)) return places
  }
  return best
}
