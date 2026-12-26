// The Shelf and its book cards share one current read.
//
// It starts as the book named in src/data/status.json (CURRENT_READ, which is also what
// the prerender writes), then switches to Hardcover's answer from /api/reading
// (netlify/lib/reading.js). That answer is kept in localStorage until it is an hour old. If the
// request fails, or the function isn't configured (netlify dev without the env vars),
// status.json stays: it's the fallback, so keep it roughly current.
//
// A Hardcover book that's also on the shelf (BOOKS in room.js) is shown with the shelf's
// title and authors and links to its card; matching is by `hardcover` slug when a BOOKS
// entry has one, otherwise by title (ignoring case, punctuation, and any subtitle).
// Anything else links to its Hardcover page.
import { useSyncExternalStore } from 'react'
import { BOOKS, CURRENT_READ } from '../data/room'

const CACHE_KEY = 'reading_v1'
export const READING_TTL_MS = 60 * 60 * 1000

const STATIC_READ = CURRENT_READ
  ? { id: CURRENT_READ.id, title: CURRENT_READ.title, by: CURRENT_READ.by, progress: CURRENT_READ.progress, url: null }
  : null

let snapshot = STATIC_READ
let started = false
const listeners = new Set()

const normalize = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '')

function shelfBook(reading) {
  const slug = reading.url?.split('/books/')[1]
  const byslug = slug && BOOKS.find((book) => book.hardcover === decodeURIComponent(slug))
  if (byslug) return byslug
  const full = normalize(reading.title)
  const main = normalize(reading.title.split(':')[0])
  return BOOKS.find((book) => [full, main].includes(normalize(book.title))) ?? null
}

// /api/reading's `reading` (or null: nothing marked Currently Reading) → the shared shape.
export function resolveReading(reading) {
  if (!reading?.title) return null
  const book = shelfBook(reading)
  return {
    id: book?.id ?? null,
    title: book?.title ?? reading.title,
    by: book?.by ?? reading.by ?? null,
    progress: Number.isFinite(reading.progress) ? reading.progress : null,
    url: reading.url ?? null,
  }
}

function emit(next) {
  snapshot = next
  for (const listener of listeners) listener()
}

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY))
    if (cached && Date.now() - cached.savedAt < READING_TTL_MS && 'reading' in cached) return cached
  } catch {
    // Corrupt or unavailable storage: fall through to the network.
  }
  return null
}

// Aged from when Hardcover was asked: the CDN can hand over an answer that is days old,
// and that one is asked for again at the next visit.
function writeCache({ reading, timestamp }) {
  try {
    const savedAt = Math.min(Date.parse(timestamp) || Date.now(), Date.now())
    localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt, reading }))
  } catch {
    // Storage full or blocked: it's refetched next visit (the CDN answers, not Hardcover).
  }
}

async function load() {
  const cached = readCache()
  if (cached) {
    emit(resolveReading(cached.reading))
    return
  }
  try {
    const response = await fetch('/api/reading', { signal: AbortSignal.timeout(8000) })
    if (!response.ok) return
    const body = await response.json()
    // Only a real answer replaces status.json; anything else keeps it.
    if (!body || typeof body !== 'object' || !('reading' in body)) return
    writeCache(body)
    emit(resolveReading(body.reading))
  } catch {
    // Offline, timed out, or no functions (plain `npm run dev`): status.json stays.
  }
}

function subscribe(listener) {
  listeners.add(listener)
  if (!started) {
    started = true
    load()
  }
  return () => listeners.delete(listener)
}

// { id, title, by, progress, url } or null. `id` is the shelf book's, or null when the
// book isn't on the shelf. The prerender always gets status.json's book.
export default function useCurrentRead() {
  return useSyncExternalStore(subscribe, () => snapshot, () => STATIC_READ)
}

export function resetCurrentRead() {
  snapshot = STATIC_READ
  started = false
}
