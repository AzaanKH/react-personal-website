import { useSyncExternalStore } from 'react'
import { roomCard } from '../data/room'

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
    return roomCard(decodeURIComponent(window.location.hash.slice(1)))
  } catch {
    return null // a malformed escape, e.g. /room#%E0
  }
}
