import { sunPhase } from '../lib/sun'

// Keep the local season on mild days, even if it rains. Snow and temperature
// extremes take priority. The existing Bellevue feed reports Fahrenheit.
export function studioWeather(mode, weather, clock) {
  if (mode !== 'auto') {
    const sky = mode === 'winter' ? 'snow' : mode === 'fall' ? 'rain' : 'clear'
    return { season: mode, sky, night: false }
  }
  const { temp, condition } = weather
  const month = clock?.month ?? 12
  let season = ['winter', 'spring', 'summer', 'fall'][Math.floor(month % 12 / 3)]
  if (condition === 'Snow' || (Number.isFinite(temp) && temp <= 42)) season = 'winter'
  else if (Number.isFinite(temp) && temp >= 75) season = 'summer'

  const sky = {
    Snow: 'snow', Drizzle: 'rain', Rain: 'rain', Thunderstorm: 'rain',
    Fog: 'mist', Clouds: 'cloudy',
  }[condition] ?? 'clear'
  // Avoid a daylight flash at midnight if the forecast is slow or offline.
  const sun = clock && sunPhase(weather, clock.at)
  const night = sun ? !sun.up : clock?.hour < 6 || clock?.hour >= 18
  return { season, sky, night }
}
