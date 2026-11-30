import { useSyncExternalStore } from 'react'
import { SECRETS } from '../data/room'

// Which of the room's six secrets this visitor has found, kept in localStorage so they
// survive a reload. A module-level store (like contactForm.js), so the HUD, the cards,
// and the toast all read the same state without a provider.

const STORAGE_KEY = 'room_secrets_v1'
const IDS = new Set(SECRETS.map((secret) => secret.id))
const EMPTY = Object.freeze({ found: [], latest: null })

let state = EMPTY
let loaded = false
const listeners = new Set()

function load() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (Array.isArray(saved)) state = { found: saved.filter((id) => IDS.has(id)), latest: null }
  } catch {
    // Storage blocked or corrupt: start empty.
  }
}

function emit() {
  for (const listener of listeners) listener()
}

export function findSecret(id) {
  load()
  if (!IDS.has(id) || state.found.includes(id)) return false
  state = { found: [...state.found, id], latest: id }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.found))
  } catch {
    // Still counts for this visit.
  }
  emit()
  return true
}

export function dismissLatestSecret() {
  if (!state.latest) return
  state = { ...state, latest: null }
  emit()
}

export function resetRoomSecrets() {
  state = EMPTY
  loaded = false
  emit()
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  load()
  return state
}

const getServerSnapshot = () => EMPTY

export function useRoomSecrets() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  return { ...snapshot, total: SECRETS.length, complete: snapshot.found.length === SECRETS.length }
}
