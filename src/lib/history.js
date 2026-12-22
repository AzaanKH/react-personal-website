// Telling our own "Back" controls from the browser's. iOS Safari draws the page you swipe
// back to before it tells us (popstate). If we then play our exit and entrance, the page
// just left flashes over it, so a move the browser made shows its result at once.
let ours = false

// Back from a control on the page, which plays its transition.
export function goBack(steps = 1) {
  ours = true
  // Every popstate listener reads it first.
  window.addEventListener('popstate', () => setTimeout(() => { ours = false }), { once: true })
  if (steps === 1) window.history.back()
  else window.history.go(-steps)
}

// Whether this popstate is one the browser may have animated: it says so where it can, and
// on touch screens Back is nearly always a swipe.
export function browserMoved(event) {
  return !ours && (Boolean(event.hasUAVisualTransition) || window.matchMedia('(pointer: coarse)').matches)
}
