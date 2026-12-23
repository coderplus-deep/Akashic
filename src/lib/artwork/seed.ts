/**
 * Seeded randomness. Nothing in the engine calls Math.random, reads the clock
 * or depends on the order essays are built in.
 *
 * A stream is named by a key such as
 *   akashic:v1|traditional-vs-digital-banking|42|geometry
 * so palette, layout, geometry and texture can each vary without moving the others.
 */

/** 32-bit string hash (xmur3 finish over FNV-1a), stable everywhere. */
export function hash32(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export interface Rand {
  (): number;
  range(a: number, b: number): number;
  /** Whole number from a to b, both included. */
  int(a: number, b: number): number;
  pick<T>(list: readonly T[]): T;
  chance(p: number): boolean;
  /** Bell-shaped, roughly -1.5 to 1.5, centred on 0. */
  bell(): number;
  weighted<T>(list: readonly T[], weight: (item: T) => number): T;
}

/** A small PRNG (mulberry32) seeded from a key. */
export function stream(key: string): Rand {
  let s = hash32(key);
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = next as Rand;
  r.range = (a, b) => a + (b - a) * next();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * next());
  r.pick = (list) => list[Math.floor(next() * list.length)]!;
  r.chance = (p) => next() < p;
  r.bell = () => next() + next() + next() - 1.5;
  r.weighted = (list, weight) => {
    const total = list.reduce((sum, item) => sum + Math.max(0, weight(item)), 0);
    let at = next() * total;
    for (const item of list) { at -= Math.max(0, weight(item)); if (at < 0) return item; }
    return list[list.length - 1]!;
  };
  return r;
}

/* ── Noise ──────────────────────────────────────────────────────────── */

/** Repeatable value in 0..1 for a pair of whole numbers. */
export function lattice(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise in 0..1. */
export function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = lattice(i, j), b = lattice(i + 1, j), c = lattice(i, j + 1), d = lattice(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Layered noise in 0..1. */
export const fbm = (x: number, y: number) =>
  0.5 * noise(x, y) + 0.27 * noise(x * 2.1 + 7, y * 2.1) + 0.15 * noise(x * 4.3, y * 4.3 + 3) + 0.08 * noise(x * 8.7, y * 8.7);
