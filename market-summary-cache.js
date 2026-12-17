// Share successful market snapshots and in-flight refreshes across visitors.
export function createMarketSummaryCache({ load, now = Date.now, ttlMs = 15000 }) {
  let snapshot;
  let expiresAt = 0;
  let pending = null;

  return function marketSummary() {
    if (snapshot !== undefined && now() < expiresAt) return Promise.resolve(snapshot);
    if (!pending) {
      pending = Promise.resolve().then(load).then(value => {
        snapshot = value;
        expiresAt = now() + ttlMs;
        return value;
      }).finally(() => { pending = null; });
    }
    return pending;
  };
}
