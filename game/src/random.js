// VOID HARVEST — a tiny seeded random source. Every run that matters
// (the screenshot scenes, the wave spawns) draws from one of these, so a
// scene can be rebuilt exactly from its seed.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A convenience wrapper with the helpers the game actually calls.
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Float in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    // True with probability p.
    chance(p) {
      return next() < p;
    },
    // One element of an array.
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    // Angle in radians, uniform over the circle.
    angle() {
      return next() * Math.PI * 2;
    },
  };
}

// Non-seeded convenience for live play (title shimmer, menu drift).
export function liveRng() {
  return makeRng((Math.random() * 0xffffffff) >>> 0);
}
