export interface Rng {
  state: number;
}

export function createRng(seed: number): Rng {
  return { state: seed >>> 0 };
}

/** Générateur Mulberry32. `state` est persisté pour reprendre une séance. */
export function nextFloat(rng: Rng): number {
  let a = rng.state | 0;
  a = (a + 0x6d2b79f5) | 0;
  rng.state = a >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextNormal(rng: Rng): number {
  const u = Math.max(nextFloat(rng), Number.EPSILON);
  const v = nextFloat(rng);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
