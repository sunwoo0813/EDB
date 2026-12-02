import 'server-only';

// Share in-flight work and cached values within this server process.
const cache = globalThis.__edbQueryCache ??= new Map();
const MAX_ENTRIES = 100;

function trimCache() {
  for (const [key, entry] of cache) {
    if (cache.size <= MAX_ENTRIES) break;
    if (!entry.pending) cache.delete(key);
  }
}

export async function cachedQuery(key, ttlMs, load) {
  const now = Date.now();
  const existing = cache.get(key);
  if (existing && (existing.pending || existing.expiresAt > now)) {
    cache.delete(key);
    cache.set(key, existing);
    return existing.pending || existing.value;
  }
  if (existing) cache.delete(key);

  const entry = {};
  entry.pending = Promise.resolve().then(load).then(value => {
    entry.value = value;
    entry.expiresAt = Date.now() + ttlMs;
    delete entry.pending;
    trimCache();
    return value;
  }).catch(error => {
    if (cache.get(key) === entry) cache.delete(key);
    throw error;
  });
  cache.set(key, entry);
  // Never evict in-flight entries: doing so would duplicate work.
  trimCache();
  return entry.pending;
}
