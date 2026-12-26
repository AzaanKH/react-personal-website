const WMO_CODES = {
  0: { condition: 'Clear', icon: 'sun', text: 'Sunny' },
  1: { condition: 'Clear', icon: 'sun', text: 'Mainly Clear' },
  2: { condition: 'Clouds', icon: 'cloud', text: 'Partly Cloudy' },
  3: { condition: 'Clouds', icon: 'cloud', text: 'Overcast' },
  45: { condition: 'Fog', icon: 'fog', text: 'Foggy' },
  48: { condition: 'Fog', icon: 'fog', text: 'Rime Fog' },
  51: { condition: 'Drizzle', icon: 'drizzle', text: 'Light Drizzle' },
  53: { condition: 'Drizzle', icon: 'drizzle', text: 'Drizzle' },
  55: { condition: 'Drizzle', icon: 'drizzle', text: 'Dense Drizzle' },
  56: { condition: 'Drizzle', icon: 'drizzle', text: 'Freezing Drizzle' },
  57: { condition: 'Drizzle', icon: 'drizzle', text: 'Freezing Drizzle' },
  61: { condition: 'Rain', icon: 'rain', text: 'Light Rain' },
  63: { condition: 'Rain', icon: 'rain', text: 'Rain' },
  65: { condition: 'Rain', icon: 'rain', text: 'Heavy Rain' },
  66: { condition: 'Rain', icon: 'rain', text: 'Freezing Rain' },
  67: { condition: 'Rain', icon: 'rain', text: 'Freezing Rain' },
  71: { condition: 'Snow', icon: 'snow', text: 'Light Snow' },
  73: { condition: 'Snow', icon: 'snow', text: 'Snow' },
  75: { condition: 'Snow', icon: 'snow', text: 'Heavy Snow' },
  77: { condition: 'Snow', icon: 'snow', text: 'Snow Grains' },
  80: { condition: 'Rain', icon: 'rain', text: 'Rain Showers' },
  81: { condition: 'Rain', icon: 'rain', text: 'Rain Showers' },
  82: { condition: 'Rain', icon: 'rain', text: 'Heavy Showers' },
  85: { condition: 'Snow', icon: 'snow', text: 'Snow Showers' },
  86: { condition: 'Snow', icon: 'snow', text: 'Heavy Snow Showers' },
  95: { condition: 'Thunderstorm', icon: 'thunderstorm', text: 'Thunderstorm' },
  96: { condition: 'Thunderstorm', icon: 'thunderstorm', text: 'Thunderstorm with Hail' },
  99: { condition: 'Thunderstorm', icon: 'thunderstorm', text: 'Thunderstorm with Hail' },
}

// Open-Meteo normally answers in well under a second, and the browser gives up at 10s.
const UPSTREAM_TIMEOUT_MS = 5000

const FALLBACK = { condition: 'Clear', icon: 'sun', text: 'Unknown' }

// Unix seconds → epoch ms; anything else is dropped.
const toMs = (values) => (Array.isArray(values) ? values.filter(Number.isFinite).map((s) => s * 1000) : [])

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  // No query param changes the answer, so `?anything` can't bypass the cache.
  'Netlify-Vary': 'query=none',
}

export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' }
  }

  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
    }
  }

  try {
    // Today's and tomorrow's sunrise/sunset ride along (src/lib/sun.js), as unix seconds,
    // so after sunset the next sunrise is already known.
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=47.61&longitude=-122.20&current=temperature_2m,weather_code&daily=sunrise,sunset&forecast_days=2&timeformat=unixtime&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FLos_Angeles'

    const res = await fetch(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) })
    if (!res.ok) throw new Error(`Open-Meteo returned ${res.status}`)

    const data = await res.json()
    const { temperature_2m, weather_code } = data.current

    const mapped = WMO_CODES[weather_code] || FALLBACK

    return {
      statusCode: 200,
      headers: {
        ...headers,
        'Cache-Control': 'public, max-age=900',
        // Fresh for 15 minutes, then served old for 45 more while it refreshes. It is shown
        // as the weather now, so never older than the hour useWeather.js keeps it.
        'Netlify-CDN-Cache-Control': 'public, durable, max-age=900, stale-while-revalidate=2700',
      },
      body: JSON.stringify({
        temp: Math.round(temperature_2m),
        condition: mapped.condition,
        icon: mapped.icon,
        text: mapped.text,
        sunrise: toMs(data.daily?.sunrise),
        sunset: toMs(data.daily?.sunset),
      }),
    }
  } catch (error) {
    console.error('Weather function error:', error)

    return {
      statusCode: 502,
      headers: {
        ...headers,
        'Cache-Control': 'public, max-age=300',
        // Kept by the browser only: a failed background refresh must not replace the CDN's
        // last good answer.
        'Netlify-CDN-Cache-Control': 'no-store',
      },
      body: JSON.stringify({
        temp: null,
        condition: null,
        icon: null,
        text: null,
        error: 'Weather data unavailable',
      }),
    }
  }
}
