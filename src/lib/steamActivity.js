import interests from '../data/interests.json'

// Steam counts non-game apps (e.g. Wallpaper Engine) as played; interests.json lists
// the ones to leave out. Titles there are only for whoever edits the file.
const HIDDEN = new Set((interests.hideFromMostPlayed ?? []).map((app) => app.appid))
export const isGame = ({ appid }) => !HIDDEN.has(Number(appid))

const MIN_PLAYED_AT = 86_400_000 // Steam gives day one of 1970 when it doesn't know.

// The game last seen being played, kept for the visit: the section unmounts between tabs.
const SEEN_KEY = 'steam_seen_playing'
export const readSeen = () => {
  try {
    const seen = JSON.parse(sessionStorage.getItem(SEEN_KEY))
    // Its time is the server's, so a visitor's clock can be a little behind it.
    return seen?.at < Date.now() + 60 * 60 * 1000 ? seen : null
  } catch {
    return null
  }
}
export const saveSeen = (game) => {
  try {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify(game))
  } catch {
    // Storage blocked: it's remembered until the section unmounts.
  }
}

// The game in the library with the latest play time, as { appid, name, header, at }. Not the
// first recent game: Steam doesn't put those in the order they were played. `seen` is a game
// this visit saw being played: the library can be an hour behind it.
export function lastPlayedGame(library = [], seen = null) {
  return library
    .filter((game) => game.name && isGame(game))
    .map((game) => ({ appid: game.appid, name: game.name, header: game.art?.header, at: game.rtime_last_played * 1000 }))
    .filter(({ at }) => at > MIN_PLAYED_AT)
    .reduce((latest, game) => (latest && latest.at >= game.at ? latest : game), seen)
}
