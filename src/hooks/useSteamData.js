import { useState, useEffect, useCallback, useMemo } from 'react';

const CACHE_KEY_PREFIX = 'steam_cache_';
const REQUEST_TIMEOUT_MS = 10000;

// Client cache lifetimes mirror the proxy's Cache-Control (netlify/lib/steam.js).
// Profile carries online / "now playing" state, so it stays short.
const CACHE_TTL = {
  profile: 60 * 1000,
  recent: 10 * 60 * 1000,
  games: 60 * 60 * 1000,
  level: 24 * 60 * 60 * 1000,
};
const DEFAULT_TTL = 5 * 60 * 1000;

// How long an expired answer is kept, for `showExpired`. An old profile would claim "Now
// playing", so it never outlives its lifetime.
const MAX_KEPT = 14 * 24 * 60 * 60 * 1000;

const getCacheKey = (endpoint) => `${CACHE_KEY_PREFIX}${endpoint}`;

// When the proxy actually queried Steam. A CDN hit replays the original value, so
// this (not the time the browser received the response) is how old the data is.
const serverTime = (data) => Date.parse(data?._metadata?.timestamp);
export const getServerTimestamp = (data) => Math.min(serverTime(data) || Infinity, Date.now());

// A saved answer lasts until a new one replaces it, so a broken one would break every visit.
// No `games` at all is fine: that's how Steam says there are none.
const isIntact = (response) => response != null
  && (response.games === undefined || (Array.isArray(response.games) && response.games.every((game) => game?.appid)));

const getCachedEntry = (endpoint) => {
  try {
    const cached = localStorage.getItem(getCacheKey(endpoint));
    if (!cached) return null;

    const { data, timestamp } = JSON.parse(cached);
    const age = Date.now() - timestamp;
    const maxAge = endpoint === 'profile' ? CACHE_TTL.profile : MAX_KEPT;
    // `age >= 0`: one saved while the device's clock ran ahead would never expire.
    if (!isIntact(data?.response) || !(age >= 0 && age <= maxAge)) {
      localStorage.removeItem(getCacheKey(endpoint));
      return null;
    }
    return { data, timestamp, fresh: age <= (CACHE_TTL[endpoint] ?? DEFAULT_TTL) };
  } catch {
    return null;
  }
};

const setCachedData = (endpoint, data) => {
  try {
    localStorage.setItem(getCacheKey(endpoint), JSON.stringify({ data, timestamp: getServerTimestamp(data) }));
  } catch {
    // Storage full or unavailable: data still renders, it just won't be cached.
  }
};

// The CDN and the browser can answer with a copy from before the last Refresh, which skips
// both. Then the saved answer is the newer one, by the server's own clock in each. Only for
// a day, so a wrong time can't keep an old answer for good.
const MAX_KEPT_AGE = 24 * 60 * 60 * 1000;
const getNewerSaved = (endpoint, data) => {
  const saved = getCachedEntry(endpoint);
  const age = Date.now() - saved?.timestamp;
  return serverTime(saved?.data) > serverTime(data) && age < MAX_KEPT_AGE ? saved : null;
};

const clearAllSteamCache = () => {
  try {
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith(CACHE_KEY_PREFIX)) localStorage.removeItem(key);
    });
  } catch {
    // Nothing to clear.
  }
};

// Maps a raw proxy response to the key/value it contributes to `steamData`. Every answer comes
// through here, saved or fetched. One that isn't `current` can't say what's on now, or what the
// last two weeks were. Times are checked against the server's clock, never the visitor's.
export function normalizeSteamResponse(endpoint, data, current) {
  const response = data?.response;
  const asOf = serverTime(data) || Date.now();
  const player = response?.players?.[0];
  const games = (response?.games ?? []).map((game) => ({
    ...game,
    ...(!current && { playtime_2weeks: undefined }),
    ...(game.rtime_last_played * 1000 > asOf && { rtime_last_played: 0 }),
  }));
  switch (endpoint) {
    case 'profile':
      return ['profile', player ? { ...player, asOf, ...(!current && { gameid: undefined, gameextrainfo: undefined }) } : null];
    case 'recent':
      return ['recentGames', games];
    case 'games':
      return ['gameLibrary', games];
    case 'level':
      return ['level', response?.player_level ?? null];
    default:
      return [endpoint, data];
  }
}

// A manual refresh adds a unique `refresh` param. `cache: 'reload'` only skips the
// browser cache, but the param is part of Netlify's CDN cache key, so it also
// guarantees a trip to Steam (see netlify/lib/steam.js).
export function buildSteamRequestUrl(endpoint, refreshNonce) {
  const params = new URLSearchParams({ endpoint });
  if (refreshNonce) params.set('refresh', String(refreshNonce));
  return `/api/steam?${params}`;
}

async function fetchEndpoint(endpoint, { signal, refreshNonce }) {
  const response = await fetch(buildSteamRequestUrl(endpoint, refreshNonce), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
    cache: refreshNonce ? 'no-store' : 'default',
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${response.status})`);
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Unexpected response from the Steam proxy');
  }
  // How far the server's clock is ahead of this one.
  const ahead = (Date.parse(response.headers.get('date')) || Date.now()) - Date.now();
  return { data: await response.json(), ahead };
}

function readInitialState(endpointList, showExpired) {
  const steamData = {};
  const fetchedAt = {};
  let complete = true;

  for (const endpoint of endpointList) {
    const entry = getCachedEntry(endpoint);
    if (!entry?.fresh) complete = false;
    if (!entry || !(entry.fresh || showExpired)) continue;
    const [key, value] = normalizeSteamResponse(endpoint, entry.data, entry.fresh);
    steamData[key] = value;
    fetchedAt[endpoint] = entry.timestamp;
  }

  return { steamData, fetchedAt, complete };
}

// "Updated" reflects the stalest data on screen, so it never claims more freshness than it has.
const oldestTimestamp = (fetchedAt) => {
  const times = Object.values(fetchedAt);
  return times.length > 0 ? Math.min(...times) : null;
};

// `showExpired` starts with the games saved on an earlier visit, without their two-week hours.
export const useSteamData = (endpoints = ['profile', 'recent'], { showExpired = false } = {}) => {
  const endpointsKey = endpoints.join(',');
  const endpointList = useMemo(() => endpointsKey.split(',').filter(Boolean), [endpointsKey]);

  const [initial] = useState(() => readInitialState(endpointList, showExpired));
  const [steamData, setSteamData] = useState(initial.steamData);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(!initial.complete);
  const [refreshing, setRefreshing] = useState(false);
  const [usingCache, setUsingCache] = useState(initial.complete);
  const [fetchedAt, setFetchedAt] = useState(initial.fetchedAt);
  // 0 = initial load; otherwise a unique nonce per Refresh click.
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    // Fresh cache for every endpoint on mount: render it without a network round trip.
    // (Derived from state rather than a ref so StrictMode's double effect run agrees.)
    if (refreshNonce === 0 && initial.complete) return;

    const controller = new AbortController();

    Promise.allSettled(
      endpointList.map((endpoint) => fetchEndpoint(endpoint, { signal: controller.signal, refreshNonce })),
    ).then((results) => {
      if (controller.signal.aborted) return;

      const updates = {};
      const updatedAt = {};
      const nextErrors = {};
      results.forEach((result, index) => {
        const endpoint = endpointList[index];
        if (result.status === 'fulfilled') {
          const newerSaved = refreshNonce === 0 ? getNewerSaved(endpoint, result.value.data) : null;
          const data = (newerSaved ?? result.value).data;
          if (!newerSaved) setCachedData(endpoint, data);
          // A profile can expire while the library is slow. The others aren't worth a check.
          const expired = endpoint === 'profile' && Date.now() + result.value.ahead - serverTime(data) > CACHE_TTL.profile;
          const [key, value] = normalizeSteamResponse(endpoint, data, newerSaved?.fresh ?? !expired);
          updates[key] = value;
          updatedAt[endpoint] = getServerTimestamp(data);
        } else {
          nextErrors[endpoint] = result.reason?.name === 'TimeoutError'
            ? 'Request timed out'
            : result.reason?.message || 'Request failed';
        }
      });

      // Failed endpoints keep whatever was shown before rather than blanking out.
      setSteamData((prev) => ({ ...prev, ...updates }));
      setFetchedAt((prev) => ({ ...prev, ...updatedAt }));
      setErrors(nextErrors);
      if (Object.keys(updates).length > 0) setUsingCache(false);
      setLoading(false);
      setRefreshing(false);
    });

    return () => controller.abort();
  }, [endpointList, refreshNonce, initial.complete]);

  const refetch = useCallback(() => {
    setRefreshing(true);
    // Strictly increasing, so two clicks in the same millisecond still differ.
    setRefreshNonce((previous) => Math.max(Date.now(), previous + 1));
  }, []);

  const failedEndpoints = Object.keys(errors);
  const hasAnyData = Object.values(steamData).some((value) =>
    Array.isArray(value) ? value.length > 0 : value != null,
  );
  const error = failedEndpoints.length === endpointList.length && !hasAnyData
    ? 'Steam data is unavailable right now.'
    : null;

  const formatPlaytime = (minutes) => {
    if (!minutes) return '0h';
    const hours = Math.round((minutes / 60) * 10) / 10;
    return hours < 1 ? `${minutes}m` : `${hours}h`;
  };

  return {
    steamData,
    loading,
    refreshing,
    error,
    errors,
    partialFailure: failedEndpoints.length > 0 && !error,
    usingCache,
    lastUpdated: oldestTimestamp(fetchedAt),
    refetch,
    formatPlaytime,
    isOnline: () => steamData.profile?.personastate === 1,
    getCurrentGame: () => steamData.recentGames?.[0] || null,
    clearCache: clearAllSteamCache,
    hasProfile: !!steamData.profile,
    hasRecentGames: !!steamData.recentGames?.length,
    hasGameLibrary: !!steamData.gameLibrary?.length,
  };
};

export default useSteamData;
