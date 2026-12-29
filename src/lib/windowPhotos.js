// Azaan's own photos, for the Seattle window. Cropped 3:2; `widths` stop at the original's size.
// Clicking goes down the list, so the three from Kerry Park are spread through it.
const FULL = [800, 1200, 1800, 2400]
export const PHOTOS = [
  { id: 'kerry-park-skyline', place: 'Kerry Park, Seattle', label: 'the skyline at night', widths: FULL },
  { id: 'lake-union-day', place: 'Lake Union, Seattle', label: 'the Space Needle across the lake by day', widths: [800, 1200, 1500] },
  { id: 'mount-rainier', place: 'Mount Rainier', label: 'the mountain with its top in the clouds', widths: [800, 1200, 1800] },
  { id: 'kerry-park-holiday', place: 'Kerry Park, Seattle', label: 'the skyline with the Needle’s holiday lights', widths: FULL },
  { id: 'drumheller-fountain', place: 'Drumheller Fountain, UW', label: 'Mount Rainier at sunset', widths: [800, 1200, 1500] },
  { id: 'kerry-park-closeup', place: 'Kerry Park, Seattle', label: 'a close-up of the Space Needle’s holiday lights', widths: FULL },
  { id: 'south-lake-union-dusk', place: 'South Lake Union, Seattle', label: 'the streetcar at dusk', widths: [800, 1200, 1500] },
]

const MINUTE = 60_000

// The photo that suits Seattle's time now: the lake by day, the streetcar around sunset and
// Kerry Park at night, with the holiday lights in December. Without a forecast, the hour
// decides between day and night, as it does for the room (studio/studioWeather.js).
export function openingPhoto(clock, phase, sunsets) {
  if (!clock) return 'kerry-park-skyline'
  if (sunsets?.some((at) => clock.at >= at - 30 * MINUTE && clock.at < at + 60 * MINUTE)) return 'south-lake-union-dusk'
  if (phase ? phase.up : clock.hour >= 6 && clock.hour < 18) return 'lake-union-day'
  return clock.month === 12 ? 'kerry-park-holiday' : 'kerry-park-skyline'
}
