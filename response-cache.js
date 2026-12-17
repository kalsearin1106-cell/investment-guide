// Bounded LRU storage: eviction only changes the next retrieval cost, never data quality.
export function createResponseCache({ maxEntries = 256, maxBytes = 32 * 1024 * 1024, now = Date.now } = {}) {
  const entries = new Map();
  let bytes = 0;
  function remove(key) {
    const entry = entries.get(key);
    if (entry) { bytes -= entry.bytes; entries.delete(key); }
  }
  function prune() {
    for (const [key, entry] of entries) if (now() >= entry.expiresAt) remove(key);
  }
  return {
    get(key) {
      const entry = entries.get(key);
      if (!entry) return undefined;
      if (now() >= entry.expiresAt) { remove(key); return undefined; }
      entries.delete(key); entries.set(key, entry);
      return entry.value;
    },
    set(key, value, ttlMs) {
      prune(); remove(key);
      const size = Buffer.byteLength(JSON.stringify(value));
      if (size > maxBytes || maxEntries < 1) return;
      while (entries.size >= maxEntries || bytes + size > maxBytes) remove(entries.keys().next().value);
      entries.set(key, { value, bytes: size, expiresAt: now() + ttlMs }); bytes += size;
    },
    values() { prune(); return Array.from(entries.values(), entry => entry.value); },
    get size() { prune(); return entries.size; },
    get bytes() { prune(); return bytes; },
  };
}
