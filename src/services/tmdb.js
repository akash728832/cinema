// TMDB Service - deduplicated, retry-enabled, offline-aware & cached
export const TMDB_KEY = 'b445400ff2b0b33483ea4974026293e3';
export const TMDB_BASE = 'https://api.themoviedb.org/3';
export const IMG_W342 = 'https://image.tmdb.org/t/p/w342';
export const IMG_W500 = 'https://image.tmdb.org/t/p/w500';
export const IMG_W780 = 'https://image.tmdb.org/t/p/w780';
export const IMG_ORI = 'https://image.tmdb.org/t/p/original';

// In-memory cache for fast repeated queries (prevents memory leaks on 2GB RAM devices)
const _apiCache = new Map();
const _apiPending = new Map();
const MAX_CACHE_SIZE = 300;

export async function tmdb(path, extra = {}) {
  const cacheKey = path + '?' + new URLSearchParams(extra).toString();
  if (_apiCache.has(cacheKey)) return _apiCache.get(cacheKey);

  // De-duplicate identical requests while the first one is still in flight.
  // This is important on low-end phones where multiple observers/clicks can
  // otherwise create several identical TMDB requests at once.
  if (_apiPending.has(cacheKey)) return _apiPending.get(cacheKey);

  const url = new URL(TMDB_BASE + path);
  url.searchParams.set('api_key', TMDB_KEY);
  Object.entries(extra).forEach(([k, v]) => {
    if (v !== undefined && v !== null) {
      url.searchParams.set(k, v);
    }
  });

  const pending = (async () => {
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new Error('No internet connection');
      }
      try {
        const r = await fetch(url.href, { signal: AbortSignal.timeout(8000) });
        if (r.ok) {
          const data = await r.json();
          // Memory guard for low-RAM devices
          if (_apiCache.size >= MAX_CACHE_SIZE) {
            const firstKey = _apiCache.keys().next().value;
            _apiCache.delete(firstKey);
          }
          _apiCache.set(cacheKey, data);
          return data;
        }
        const retryable = r.status === 408 || r.status === 425 || r.status === 429 || r.status >= 500;
        if (!retryable) throw new Error(`TMDB ${r.status}`);
        const retryAfter = Number(r.headers.get('Retry-After')) || 0;
        const wait = Math.max(retryAfter * 1000, 400 * (attempt + 1));
        if (attempt < 2) await new Promise(resolve => setTimeout(resolve, Math.min(wait, 2000)));
        lastErr = new Error(`TMDB ${r.status}`);
      } catch (e) {
        lastErr = e;
        if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
    throw lastErr || new Error('TMDB request failed');
  })();

  _apiPending.set(cacheKey, pending);
  try {
    return await pending;
  } finally {
    _apiPending.delete(cacheKey);
  }
}

export async function fetchJsonRetry(url, attempts = 3) {
  let lastErr = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('No internet connection');
    }
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (r.ok) return await r.json();
      const retryable = r.status === 408 || r.status === 425 || r.status === 429 || r.status >= 500;
      if (!retryable) throw new Error(`HTTP ${r.status}`);
      lastErr = new Error(`HTTP ${r.status}`);
    } catch (e) {
      lastErr = e;
    }
    if (attempt < attempts - 1) await new Promise(r => setTimeout(r, 400 * (attempt + 1)));
  }
  throw lastErr || new Error('Request failed');
}

// Runtime Cache & Queue (Lightweight concurrency queue)
const _rtCache = {};
const _rtQueue = [];
let _rtActive = 0;
const RT_MAX = 3;

function _processRtQueue() {
  while (_rtActive < RT_MAX && _rtQueue.length) {
    const { id, resolve } = _rtQueue.shift();
    _rtActive++;
    fetch(`${TMDB_BASE}/movie/${id}?api_key=${TMDB_KEY}`, { signal: AbortSignal.timeout(6000) })
      .then(r => (r.ok ? r.json() : { runtime: 0 }))
      .then(d => {
        _rtCache[id] = d.runtime || 0;
        resolve(_rtCache[id]);
      })
      .catch(() => {
        _rtCache[id] = 0;
        resolve(0);
      })
      .finally(() => {
        _rtActive--;
        _processRtQueue();
      });
  }
}

export function getRuntime(id) {
  if (_rtCache[id] !== undefined) return Promise.resolve(_rtCache[id]);
  return new Promise(resolve => {
    _rtQueue.push({ id, resolve });
    _processRtQueue();
  });
}
