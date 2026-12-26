// Provider CDN URLs for the room's shelves. The trilogy uses local copies in room.js.

// TMDB poster_path values look like "/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg". w342 is crisp
// at the shelf's widest column on a 2x display.
export const tmdbPoster = (posterPath) => (posterPath ? `https://image.tmdb.org/t/p/w342${posterPath}` : null)

// Steam's portrait library capsule (600x900, 2:3 like TMDB). Very old or small games
// don't have one, so callers fall back to the landscape header.
const STEAM_ASSETS = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps'
export const steamPoster = (appid) => `${STEAM_ASSETS}/${appid}/library_600x900.jpg`
export const steamHeader = (appid) => `${STEAM_ASSETS}/${appid}/header.jpg`
// Live Steam data carries `art` from /api/steam (the real paths, needed for newer games
// whose images live in hashed folders); without it, use the fixed paths.
export const steamArt = (appid, art) => ({
  src: art?.capsule ?? steamPoster(appid),
  fallbackSrc: art?.header ?? steamHeader(appid),
  // The fixed paths have no second size: library_600x900 is really 300x450.
  small: art?.capsuleSmall && { src: art.capsuleSmall, width: 300 },
})
export const steamStoreUrl = (appid) => `https://store.steampowered.com/app/${appid}`

// IGDB cover image_id, e.g. "co2crj". t_cover_big_2x is 528x748 (roughly 3:4).
export const igdbCover = (imageId) =>
  imageId ? `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${imageId}.jpg` : null
// The same cover at half the size (264x374), for a tile.
export const igdbSmallCover = (imageId) =>
  imageId ? { src: `https://images.igdb.com/igdb/image/upload/t_cover_big/${imageId}.jpg`, width: 264 } : null

// For an <img> that shows a picture in a small slot. `small` is the picture at a lower
// resolution: { src, width }, and `width` is the full one's, twice that unless given.
export const smallerSource = ({ src, small, width = small?.width * 2 }, sizes) =>
  (small ? { srcSet: `${small.src} ${small.width}w, ${src} ${width}w`, sizes } : {})

// What a tile's <img> tries, in order: the small picture (or the full one, on a screen that
// needs it), the full one alone, then the fallback.
export const tileSources = ({ src, small, fallbackSrc }, sizes) => [
  src && small && { src, ...smallerSource({ src, small }, sizes) },
  src && { src },
  fallbackSrc && { src: fallbackSrc, isFallback: true },
].filter(Boolean)

export const PLATFORM_LABELS = {
  steam: 'Steam',
  pc: 'PC',
  ps5: 'PS5',
  ps4: 'PS4',
  switch: 'Switch',
  switch2: 'Switch 2',
  xbox: 'Xbox',
  wiiu: 'Wii U',
  wii: 'Wii',
  '3ds': '3DS',
  ds: 'DS',
}

// Steam games can be linked to the store and get live hours; everything else uses
// the IGDB cover and the hours typed into the data file.
export function gamePoster(game) {
  if (game.appid) return steamArt(game.appid, game.art)
  return { src: igdbCover(game.cover), fallbackSrc: null }
}

export function formatHours(minutes) {
  if (!minutes) return null
  const hours = minutes / 60
  if (hours < 1) return `${minutes}m`
  return `${hours < 10 ? Math.round(hours * 10) / 10 : Math.round(hours).toLocaleString()}h`
}
