// The 3D room outlives the page that shows it. Building it (renderer, geometry,
// shelf art, shaders) takes long enough to show the loading lamp, so when Home or
// the Room unmounts, its engine and canvas are parked here and the next page to show
// the room takes them back instead of building another. One room is kept at most;
// it holds a WebGL context while parked. No three.js here: camera.js stays lazy.
let kept = null

// The season the kept room was built with, so the next page shows the same decor.
export function keptSeason() {
  return kept?.season ?? null
}

function fits(room, season) {
  return room.season === season && !room.engine.lost?.()
}

export function canReuseRoom(season) {
  return Boolean(kept) && fits(kept, season)
}

// Hands over the kept room if it matches, and disposes it otherwise.
export function takeRoom(season) {
  const room = kept
  kept = null
  if (!room) return null
  if (fits(room, season)) return room
  room.engine.dispose()
  return null
}

// Also called by a page while it fades out, with the room still on screen: the next
// page renders before the leaving one unmounts, and needs to know a room is coming.
export function keepRoom(room) {
  if (kept && kept.engine !== room.engine) kept.engine.dispose()
  kept = room
}

export function withdrawRoom(engine) {
  if (kept?.engine === engine) kept = null
}

export function dropRoom() {
  kept?.engine.dispose()
  kept = null
}

// For tests: each one starts without a room.
export const resetKeptRoom = dropRoom
