import { lattice } from './seed.ts';

/**
 * Paper and ink texture, kept in small repeating tiles so that a page costs one
 * lookup per pixel. The tiles are the same for every essay; each sheet reads
 * them from its own seeded offset.
 */
export const TILE = 1024;
const MASK = TILE - 1;

function periodic(x: number, y: number, period: number, salt: number): number {
  const i = Math.floor(x), j = Math.floor(y);
  let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const p = (a: number, b: number) => lattice((((a % period) + period) % period) + salt, (((b % period) + period) % period) + salt * 7);
  const a = p(i, j), b = p(i + 1, j), c = p(i, j + 1), d = p(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const step = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One small blur of a tile, wrapping at its edges. */
function soften(a: Float32Array): Float32Array {
  const out = new Float32Array(a.length);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    let sum = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) sum += a[((y + j) & MASK) * TILE + ((x + i) & MASK)]! * (2 - Math.abs(i)) * (2 - Math.abs(j));
    out[y * TILE + x] = 0.5 + (sum / 16 - 0.5) * 1.7;
  }
  return out;
}

interface Tiles { grain: Float32Array; mottle: Float32Array; tooth: Float32Array }
let made: Tiles | undefined;

export function tiles(): Tiles {
  if (made) return made;
  const grain = new Float32Array(TILE * TILE), mottle = new Float32Array(TILE * TILE), tooth = new Float32Array(TILE * TILE);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const i = y * TILE + x;
    // Fine grain: mostly a two-to-three-pixel softness, so it reads as paper and still compresses.
    grain[i] = (lattice(x + 11, y + 5) - 0.5) * 0.5 + (periodic(x / 2, y / 2, TILE / 2, 31) - 0.5) * 0.75 + (periodic(x / 32, y / 2, TILE / 2, 57) - 0.5) * 0.35;
    mottle[i] = 0.6 * periodic(x / 128, y / 128, 8, 71) + 0.28 * periodic(x / 64, y / 64, 16, 83) + 0.12 * periodic(x / 32, y / 32, 32, 97) - 0.5;
  }
  // How much ink fails to take: soft-edged specks that gather in broad patches.
  let speck: Float32Array = new Float32Array(TILE * TILE);
  for (let i = 0; i < speck.length; i++) speck[i] = lattice(i & MASK, (i >> 10) + 4096);
  for (let pass = 0; pass < 2; pass++) speck = soften(speck);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const i = y * TILE + x, patch = 0.65 * periodic(x / 64, y / 64, 16, 41) + 0.35 * periodic(x / 16, y / 16, 64, 43);
    tooth[i] = 0.62 * step(0.6, 0.82, speck[i]! + (patch - 0.5) * 0.22) + 0.1 * step(0.5, 0.8, patch);
  }
  // Paper fibres: short curved hairs, some lighter and some darker than the sheet.
  for (let k = 0; k < 900; k++) {
    let x = lattice(k, 1) * TILE, y = lattice(k, 2) * TILE, a = lattice(k, 3) * Math.PI * 2;
    const bend = (lattice(k, 4) - 0.5) * 0.09, length = 14 + lattice(k, 5) * 46, tone = lattice(k, 6) < 0.6 ? -0.55 : 0.5;
    for (let s = 0; s < length; s++) {
      const i = (Math.floor(y) & MASK) * TILE + (Math.floor(x) & MASK);
      grain[i] = grain[i]! + tone * Math.sin((s / length) * Math.PI);
      x += Math.cos(a); y += Math.sin(a); a += bend;
    }
  }
  return (made = { grain, mottle, tooth });
}

/** Box blur (three passes, close to a Gaussian) of a coverage layer. */
export function blur(src: ArrayLike<number>, w: number, h: number, radius: number): Float32Array {
  const a = Float32Array.from(src), b = new Float32Array(w * h), r = Math.max(1, Math.round(radius / 1.7)), k = 1 / (2 * r + 1);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = a[row]! * (r + 1);
      for (let x = 0; x < r; x++) sum += a[row + Math.min(w - 1, x)]!;
      for (let x = 0; x < w; x++) {
        sum += a[row + Math.min(w - 1, x + r)]! - (x > 0 ? a[row + Math.max(0, x - r - 1)]! : a[row]!);
        b[row + x] = sum * k;
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = b[x]! * (r + 1);
      for (let y = 0; y < r; y++) sum += b[Math.min(h - 1, y) * w + x]!;
      for (let y = 0; y < h; y++) {
        sum += b[Math.min(h - 1, y + r) * w + x]! - (y > 0 ? b[Math.max(0, y - r - 1) * w + x]! : b[x]!);
        a[y * w + x] = sum * k;
      }
    }
  }
  return a;
}

/** Exact distance, in pixels, from every inside pixel to the edge of a mask (Felzenszwalb and Huttenlocher). */
export function distance(inside: (i: number) => boolean, w: number, h: number): Float32Array {
  const INF = 1e12, out = new Float32Array(w * h), size = Math.max(w, h);
  const f = new Float64Array(size), d = new Float64Array(size), z = new Float64Array(size + 1), v = new Int32Array(size);
  const pass = (len: number) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
      while (s <= z[k]!) { k--; s = (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1]! < q) k++; const g = q - v[k]!; d[q] = g * g + f[v[k]!]!; }
  };
  const grid = new Float64Array(w * h);
  for (let i = 0; i < grid.length; i++) grid[i] = inside(i) ? INF : 0;
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]!; pass(h); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]!; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]!; pass(w); for (let x = 0; x < w; x++) out[y * w + x] = Math.sqrt(Math.min(d[x]!, 1e9)); }
  return out;
}
