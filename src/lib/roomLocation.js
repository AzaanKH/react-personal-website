import { useSyncExternalStore } from 'react'
import { objectById, SHELF_GROUPS, WALLS } from '../data/room'

// Keep the phone layout when turning a phone sideways, without changing short laptops.
const PHONE = '(max-width: 760px), (pointer: coarse) and (max-height: 500px) and (max-width: 960px)'

function subscribe(onChange) {
  const query = window.matchMedia(PHONE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

export function usePhoneLayout() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false)
}

export function hashObject() {
  try {
    return objectById(decodeURIComponent(window.location.hash.slice(1)))
  } catch {
    return null // a malformed escape, e.g. /room#%E0
  }
}

// Both a camera link and a long-page section link lead to the same place on a phone.
export function phoneLocation() {
  const hash = window.location.hash.slice(1)
  const object = hashObject()
  if (object) {
    const group = object.wall === 'shelf' ? SHELF_GROUPS.find(item => item.matches(object))?.id : undefined
    return { view: object.wall, group }
  }
  if (hash === 'gaming' || hash === 'football') return { view: 'screen', group: hash }
  if (['movies', 'shows', 'anime'].includes(hash)) return { view: 'shelf', group: 'movies', section: hash }
  const wall = WALLS.find(item => hash === item.id || hash === `view-${item.id}`)
  return { view: wall?.id ?? 'home', group: window.history.state?.roomGroup }
}
