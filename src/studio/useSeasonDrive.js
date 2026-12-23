import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { yardLine, planDrive } from '../lib/fantasySeason'
import { usePrefersReducedMotion } from '../lib/motion'

// The fantasy season on the TV (seasonDrive.js), shared by the Room's two layouts: the football
// collection says what the season is (`onSeason`) and asks for it again (`onReplay`), and the
// scene plays it. Without 3D, or under reduced motion, there is nothing to replay.
export default function useSeasonDrive() {
  const [season, setSeason] = useState(null)
  const [run, setRun] = useState(0)
  const [flat, setFlat] = useState(false)
  const reduced = usePrefersReducedMotion()
  const replay = useCallback(() => {
    setRun(count => count + 1)
    // On a phone the TV may have been scrolled away.
    document.querySelector('.model-view')?.scrollIntoView?.({ block: 'nearest' })
  }, [])
  return {
    drive: { season, run },
    football: { onSeason: setSeason, onReplay: flat || reduced ? undefined : replay },
    onStill: useCallback(() => setFlat(true), []),
  }
}

export const driveLabel = season =>
  `Azaan’s fantasy football season on the TV, as a drive down the field. The ball is ${yardLine(planDrive(season).at)}.`

// The scene's half. `showing`: the football collection is open. It plays when a visitor opens
// it, and a direct link or a swipe back goes straight to how it ends, as projects do.
export function useDriveOnTv(engine, { ready, showing, still, drive }) {
  const { season, run } = drive
  // The page asks Sleeper again every few minutes, mostly for the same answer.
  const key = showing && season ? JSON.stringify([season.weeks, season.playoffs, season.record]) : null
  const direct = useRef(showing)
  const played = useRef(run)
  const show = useEffectEvent(again => engine.current?.season?.(season, again || !direct.current && !still))
  useEffect(() => {
    if (!showing) direct.current = false
  }, [showing])
  useEffect(() => {
    if (!ready || !key) return
    const room = engine.current
    show(false)
    return () => room.season?.()
  }, [engine, ready, key])
  useEffect(() => {
    if (run === played.current) return
    played.current = run
    if (ready && key) show(true)
  }, [run, ready, key])
}
