import re
def sub(f,pairs):
    s=open(f).read()
    for a,b in pairs:
        assert s.count(a)==1,(f,a,s.count(a)); s=s.replace(a,b)
    open(f,'w').write(s)
sub('src/lib/sleeper.js',[
("const response = await fetch(`${base}${path}`, { signal })","const response = await fetch(`${base}${path}`, { signal: withTimeout(signal, 8000), cache: /matchups|rosters|schedule/.test(base + path) ? 'no-cache' : 'default' })"),
("  const [rosters, users, matchups, schedule, { source, saved, fetched }] = await Promise.all([","  const scheduled = week ? fetchSchedule(seasonType, season, signal, scheduleTimeoutMs) : Promise.resolve(null)\n  const [rosters, users, matchups, { source, saved, fetched }] = await Promise.all(["),
("    week ? fetchSchedule(seasonType, season, signal, scheduleTimeoutMs) : Promise.resolve(null),\n    history,","    history,"),
("matchups, schedule, userId })\n  if (!summary) return null","matchups, schedule: null, userId })\n  if (!summary) return null"),
("  return { ...score, ...await fetched }","  const [schedule, seasonData] = await Promise.all([scheduled, fetched])\n  if (score.matchup && schedule) score.matchup = { ...score.matchup, gameStatus: weekGameStatus(schedule, week) }\n  return { ...score, ...seasonData }"),
])
sub('src/hooks/useSleeper.js',[
("// Polls Sleeper every","let warming\nexport function warmSleeper() {\n  if (!isStale()) return\n  warming ??= fetchSleeperSummary({ known: readCache() ?? undefined }).then(writeCache).catch(() => {}).finally(() => { warming = null })\n}\n\n// Polls Sleeper every"),
("    document.addEventListener('visibilitychange', handleVisibility)\n","    document.addEventListener('visibilitychange', handleVisibility)\n    window.addEventListener('online', handleVisibility)\n"),
("      document.removeEventListener('visibilitychange', handleVisibility)\n","      document.removeEventListener('visibilitychange', handleVisibility)\n      window.removeEventListener('online', handleVisibility)\n"),
])
sub('src/lib/nflPlayers.js',[("fetch('/api/nfl-players')","fetch('/api/nfl-players', { signal: AbortSignal.timeout(10000) })")])
s=open('src/studio/ClayCollection.jsx').read()
s=s.replace("import useGameDay from '../lib/gameDay'","import useGameDay from '../lib/gameDay'\nimport { useEffect as useWarm } from 'react'\nimport { warmSleeper } from '../hooks/useSleeper'",1)
a="  const { onOpen } = actions\n  if (wall === 'shelf')"; assert s.count(a)==1
s=s.replace(a,"  const { onOpen } = actions\n  useWarm(() => { if (wall === 'screen' && group !== 'football') warmSleeper() }, [wall, group])\n  if (wall === 'shelf')"); open('src/studio/ClayCollection.jsx','w').write(s)
f='src/hooks/useSteamData.js'; s=open(f).read()
s=s.replace("""    if (Date.now() - timestamp > (CACHE_TTL[endpoint] ?? DEFAULT_TTL)) {
      localStorage.removeItem(getCacheKey(endpoint));
      return null;
    }
    return { data, timestamp };""","""    const expired = Date.now() - timestamp > (CACHE_TTL[endpoint] ?? DEFAULT_TTL);
    if (expired && endpoint === 'profile') return null; // never an old "Now playing"
    return { data, timestamp, expired };""")
s=s.replace("""    fetchedAt[endpoint] = entry.timestamp;
""","""    fetchedAt[endpoint] = entry.timestamp;
    if (entry.expired) complete = false; else fresh.add(endpoint);
""").replace("  let complete = true;\n","  let complete = true;\n  const fresh = new Set();\n").replace("return { steamData, fetchedAt, complete };","return { steamData, fetchedAt, complete, fresh, usable: endpointList.some((e) => e !== 'profile' && fetchedAt[e]) };")
s=s.replace("useState(!initial.complete);\n  const [refreshing","useState(!initial.usable);\n  const [refreshing")
i=s.index("    Promise.allSettled("); j=s.index("    return () => controller.abort();")
s=s[:i]+"""    const wanted = refreshNonce ? endpointList : endpointList.filter((endpoint) => !initial.fresh.has(endpoint));
    const nextErrors = {};
    Promise.all(wanted.map((endpoint) => fetchEndpoint(endpoint, { signal: controller.signal, refreshNonce }).then((data) => {
      if (controller.signal.aborted) return;
      setCachedData(endpoint, data);
      const [key, value] = normalizeSteamResponse(endpoint, data);
      setSteamData((prev) => ({ ...prev, [key]: value }));
      setFetchedAt((prev) => ({ ...prev, [endpoint]: getServerTimestamp(data) }));
      setUsingCache(false);
      if (endpoint !== 'profile') setLoading(false);
    }).catch((reason) => {
      nextErrors[endpoint] = reason?.name === 'TimeoutError' ? 'Request timed out' : reason?.message || 'Request failed';
    }))).then(() => {
      if (controller.signal.aborted) return;
      setErrors(nextErrors);
      setLoading(false);
      setRefreshing(false);
    });

"""+s[j:]
s=s.replace("[endpointList, refreshNonce, initial.complete]","[endpointList, refreshNonce, initial]")
open(f,'w').write(s)
