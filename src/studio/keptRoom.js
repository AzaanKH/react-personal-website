// The 3D room outlives the page that shows it. Building it (renderer, geometry,
// shelf art, shaders) takes long enough to show the loading lamp, so when Home or
// the Room unmounts, its engine and canvas are parked here and the next page to show
// the room takes them back instead of building another. One room is kept at most;
// it holds a WebGL context while parked. No three.js here: camera.js stays lazy.
//
// It's here from the moment it's built, on screen too. What replaces it, the next page or
// the Room's other layout, renders before the old one unmounts, and has to know then that a
// room is coming.
let kept = null

// The season the room was built with, so the next page shows the same decor.
export function keptSeason() {
  return kept?.season ?? null
}

function fits(room, season) {
  return room.season === season && !room.engine.lost?.()
}

export function canReuseRoom(season) {
  return Boolean(kept) && fits(kept, season)
}

// Hands over the room if it matches, and disposes it otherwise: it would only hold on to
// a WebGL context.
export function takeRoom(season) {
  if (canReuseRoom(season)) return kept
  dropRoom()
  return null
}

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
