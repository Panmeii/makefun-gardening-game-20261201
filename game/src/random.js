// A tiny seeded random number generator (mulberry32): the same seed always deals
// the same weather, weeds and pests, so a screenshot staged from a seed is stable.
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max] from the generator. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** One item of `list`, picked by the generator. */
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}
