// Speed helpers.
// 1) installFetchDedupe(): identical public GET calls to the API made within a few seconds share one
//    network request (the home page used to ask for /locations three times).
// 2) cachedJson(): stale-while-revalidate. Returns the last good response from localStorage right away
//    and refreshes it in the background, so a returning visitor sees the page instantly.

const PREFIX = "bus:cache:";
const PRIVATE = /passangers|passenger|ticket|user|agent|login|booking|payment|coupon/i;

export function installFetchDedupe(ttl = 15000) {
  if (window.__fetchDedupe) return;
  window.__fetchDedupe = true;
  const original = window.fetch.bind(window);
  const inflight = new Map();
  window.fetch = (input, init = {}) => {
    const url = typeof input === "string" ? input : input?.url;
    const method = (init.method || (typeof input !== "string" && input?.method) || "GET").toUpperCase();
    if (method !== "GET" || !url || !url.includes("/modules/api/") || PRIVATE.test(url) || init.headers?.Authorization) {
      return original(input, init);
    }
    const hit = inflight.get(url);
    if (hit && Date.now() - hit.t < ttl) return hit.p.then((r) => r.clone());
    // shared request must not be cancelled by one caller's AbortController
    const { signal, ...rest } = init;
    const p = original(url, rest);
    inflight.set(url, { p, t: Date.now() });
    p.then((r) => !r.ok && inflight.delete(url), () => inflight.delete(url));
    return p.then((r) => r.clone());
  };
}

export const readCache = (key) => {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw).v : undefined;
  } catch (e) {
    return undefined;
  }
};

const writeCache = (key, v) => {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ v, t: Date.now() }));
  } catch (e) {
    /* quota: ignore */
  }
};

/** onData is called with the cached value first (if any), then with the fresh one when it differs. */
export function cachedJson(key, url, pick, onData) {
  const cached = readCache(key);
  if (cached !== undefined) onData(cached, true);
  return fetch(url)
    .then((r) => r.json())
    .then((res) => {
      const v = pick(res);
      if (v === undefined) return;
      if (JSON.stringify(v) !== JSON.stringify(cached)) onData(v, false);
      writeCache(key, v);
    })
    .catch(() => {});
}
