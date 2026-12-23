import { useContext, useState } from 'react'
import { ChevronDown, Flower2, House, Leaf, Snowflake, Sun } from 'lucide-react'
import useWeather from '../hooks/useWeather'
import { useSeattleClock } from '../lib/seattleTime'
import { StudioContext } from './context'
import { keptSeason } from './keptRoom'
import { studioWeather } from './studioWeather'

const icons = { winter: Snowflake, spring: Flower2, summer: Sun, fall: Leaf, original: House }
const label = id => id === 'original' ? 'Classic' : id[0].toUpperCase() + id.slice(1)

export default function SeasonalStudio({ children, view }) {
  const { season: mode, setSeason, dark, preview, look, sky } = useContext(StudioContext)
  const weather = useWeather()
  const clock = useSeattleClock()
  const live = studioWeather(mode, weather, clock)
  if (sky) live.sky = sky

  // Use whatever forecast is available when the first scene is built.
  // A still image is ready immediately. Later forecasts only change sky and light.
  // A room kept from an earlier page keeps its decor, so it can be shown again.
  const webgl = typeof window === 'undefined' || Boolean(window.WebGL2RenderingContext)
  const [builtSeason, setBuiltSeason] = useState(() => webgl ? keptSeason() : live.season)
  const season = mode === 'auto' ? builtSeason ?? live.season : mode
  const Icon = icons[season]
  const source = Number.isFinite(weather.temp)
    ? `Bellevue · ${weather.temp}°F · ${weather.text || weather.condition}`
    : weather.loading ? 'Checking Bellevue weather' : 'Using the Seattle calendar'
  return (
    <div className="seasonal-studio" data-season={season} data-sky={live.sky} data-look={look}>
      {children({
        webgl, season, onBuild: mode === 'auto' ? setBuiltSeason : undefined,
        sky: live.sky, dark: dark || live.night, festive: mode === 'winter' || clock?.month === 12,
      }, mode)}
      {import.meta.env.DEV && preview && clock && setSeason && (!view || view === 'home') && (
        <label className="season-control" title={mode === 'auto' ? source : 'Change season'}>
          <Icon size={17} aria-hidden="true" />
          <span aria-live="polite">{mode === 'auto' && 'Auto · '}{label(season)}</span>
          <ChevronDown size={14} aria-hidden="true" />
          <select aria-label="Studio season" value={mode} onChange={e => setSeason(e.target.value)}>
            {['auto', ...Object.keys(icons)].map(id => <option key={id} value={id}>{id === 'auto' ? `Auto — ${source}` : label(id)}</option>)}
          </select>
        </label>
      )}
    </div>
  )
}
