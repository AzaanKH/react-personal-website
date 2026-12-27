// The ways the room can be drawn. `clay` is the room as built (model.js); the others redraw
// the same scene (lookRenderer.js), so every wall, card and label works in all of them.
// The Room's Style button (LookMenu.jsx) picks one, and Home shows the same. No three.js here.
//
// `moves`: something around the room keeps moving, so the menu can stop it.
export const LOOKS = [
  { id: 'clay', name: 'Clay' },
  { id: 'anime', name: 'Anime', moves: true },
  { id: 'watercolour', name: 'Storybook' },
  { id: 'pixel', name: 'Pixel', moves: true },
  { id: 'blueprint', name: 'Blueprint' },
]
export const SKIES = ['clear', 'cloudy', 'mist', 'rain', 'snow']
export const SEASONS = ['winter', 'spring', 'summer', 'fall', 'original']

const KEY = 'room_look_v1'
const known = id => LOOKS.some(look => look.id === id)

function stored() {
  try {
    return JSON.parse(localStorage.getItem(KEY))
  } catch {
    return null // Storage blocked or unreadable.
  }
}

// What to show first: the URL's ?look (to share or try one, never saved), then this visitor's
// last choice, then clay. ?sky=snow stands in for the live weather in the same way.
export function readLook() {
  if (typeof window === 'undefined') return { look: 'clay', moving: true }
  const query = new URLSearchParams(window.location.search)
  const saved = stored()
  const look = [query.get('look'), saved?.look].find(known) ?? 'clay'
  const sky = SKIES.find(id => id === query.get('sky'))
  return { look, moving: saved?.moving !== false, sky }
}

// ?season=fall, likewise. Otherwise the season follows Bellevue's (studioWeather.js).
export function readSeason() {
  const asked = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('season')
  return SEASONS.find(id => id === asked) ?? 'auto'
}

// Whether this visitor has ever picked a style.
export const choseLook = () => known(stored()?.look)

// Saves only what was chosen, so turning the scenery off doesn't keep a ?look as well.
export function saveLook(change) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...stored(), ...change }))
  } catch {
    // Then it lasts until the tab closes.
  }
}
