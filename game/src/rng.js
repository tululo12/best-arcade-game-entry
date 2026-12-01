// Seeded random source: every run is reproducible from its seed, so the
// wave patterns a player faces are the same for the same seed.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  }
  return {
    next,
    range(lo, hi) {
      return lo + next() * (hi - lo);
    },
    int(lo, hi) {
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
  };
}

export function seedFromQuery() {
  const raw = new URLSearchParams(location.search).get('seed');
  const value = raw === null ? NaN : Number(raw);
  return Number.isFinite(value) ? value >>> 0 : (Date.now() % 1000000000) >>> 0;
}
