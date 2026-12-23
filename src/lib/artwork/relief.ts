import type { Frame } from './composition.ts';
import { contrast, isDark } from './palettes.ts';
import type { InkOptions, Proof } from './primitives.ts';
import { noise } from './seed.ts';
import { raster } from './svg.ts';
import { blur, distance } from './textures.ts';
import type { Hex, Pt } from './types.ts';

/**
 * Reliefs. A subject is modelled once, as a solid, a carved silhouette or a
 * formula, and becomes a Surface: how dark each point is and which way its
 * hatching runs. Each style then prints that same surface its own way.
 */

const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

export interface Surface {
  /** Window on the page, in page pixels. */
  x: number; y: number; w: number; h: number;
  /** Samples per page pixel. */
  ss: number;
  /** 0 bright to 1 dark. */
  tone: Float32Array;
  /** Hatching follows lines of equal v; cross-hatching follows w. */
  v: Float32Array;
  w2: Float32Array;
  /** Which part this is. 0 is nothing, -1 is a shadow cast on the ground. */
  id: Int32Array;
  /** How fast v changes across a flat area, for surfaces that have one. Keeps its ruling even. */
  even?: number;
}

/** Where a subject sits: its centre and the pixels per unit of its size. */
export interface Place { x: number; y: number; size: number }

export type Subject = (f: Frame, at: Place, ss?: number) => Surface;

function windowOf(f: Frame, x0: number, y0: number, x1: number, y1: number, ss: number): Surface {
  const x = Math.max(0, Math.floor(x0)), y = Math.max(0, Math.floor(y0));
  const w = Math.max(1, Math.min(f.w, Math.ceil(x1)) - x), h = Math.max(1, Math.min(f.h, Math.ceil(y1)) - y);
  const count = Math.round(w * ss) * Math.round(h * ss);
  return { x, y, w, h, ss, tone: new Float32Array(count), v: new Float32Array(count), w2: new Float32Array(count), id: new Int32Array(count) };
}
export const widthOf = (s: Surface) => Math.round(s.w * s.ss);
export const heightOf = (s: Surface) => Math.round(s.h * s.ss);

/* ── Solids: signed distance functions, lit from the upper left ─────── */

type V3 = [number, number, number];
export interface Material {
  v?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number;
  /** Added darkness, and a multiplier on shading. */
  dark?: number;
  gain?: number;
}
export interface Solid {
  /** Distance to the nearest part. Built with begin(), put() and nearest(). */
  map: (x: number, y: number, z: number) => number;
  materials?: Material[];
  /** Radius of a sphere, about `centre`, that holds the whole solid. */
  bound: number;
  /** Solid units that fill one unit of place.size. */
  unit: number;
  centre?: V3;
  yaw?: number; pitch?: number; roll?: number;
  /** A plane that catches the shadow: normal and offset. */
  floor?: [number, number, number, number];
  /** How far from the centre the shadow may fall, in solid units. */
  reach?: number;
  light?: V3;
  /** Fraction of the distance to step; lower for shapes whose distance is approximate. */
  stride?: number;
  /** Draw a line where the surface turns sharply. */
  crease?: boolean;
  gamma?: number;
}

let D = 0, MAT = 0, PART = 0;
export const begin = () => { D = 1e9; MAT = 0; PART = 0; };
/** Offers one part of the solid: its distance, material and part number (0..999). */
export const put = (d: number, material = 0, part = 0) => { if (d < D) { D = d; MAT = material; PART = part; } };
export const nearest = () => D;

const { abs, max, min, sin, cos, sqrt, floor } = Math;
/** Length of a line. Math.hypot also guards against overflow, at many times the cost. */
export const hypot = (a: number, b: number, c = 0) => sqrt(a * a + b * b + c * c);
export const box = (x: number, y: number, z: number, a: number, b: number, c: number) => {
  const p = abs(x) - a, q = abs(y) - b, r = abs(z) - c, P = max(p, 0), Q = max(q, 0), R = max(r, 0);
  return sqrt(P * P + Q * Q + R * R) + min(max(p, q, r), 0);
};
/** Upright cylinder. */
export const drum = (x: number, y: number, z: number, r: number, half: number) => {
  const a = sqrt(x * x + z * z) - r, b = abs(y) - half, A = max(a, 0), B = max(b, 0);
  return min(max(a, b), 0) + sqrt(A * A + B * B);
};
/** Cylinder facing the reader. */
export const disc = (x: number, y: number, z: number, r: number, half: number) => drum(x, z, y, r, half);
/** Rod between two points, tapering from ra to rb. */
export const rod = (x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb = ra) => {
  const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
  const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
  const qx = px - dx * h, qy = py - dy * h, qz = pz - dz * h;
  return sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * h);
};
/** Ring lying flat. */
export const hoop = (x: number, y: number, z: number, R: number, r: number) => { const a = sqrt(x * x + z * z) - R; return sqrt(a * a + y * y) - r; };
/** A turned shape: radius given as a function of height. */
export const lathe = (x: number, y: number, z: number, radius: (y: number) => number, low: number, high: number) =>
  max(sqrt(x * x + z * z) - radius(clamp(y, low, high)), y - high, low - y);

/**
 * For solids made of many parts. Space is cut into small cubes, and each cube
 * remembers which parts can be nearest somewhere inside it, so a point asks
 * three parts instead of forty and gets the same answer. `distance` may be a
 * rough one: say in `loose` by how much. `rank` keeps the runners-up as well.
 */
export function candidates(count: number, distance: (i: number, x: number, y: number, z: number) => number, reach: number, { loose = 0, rank = 1, cells = 20 } = {}): (x: number, y: number, z: number) => readonly number[] {
  const side = (2 * reach) / cells, slack = side * 1.74 + loose;
  const all = Array.from({ length: count }, (_, i) => i), known: (readonly number[] | undefined)[] = new Array(cells ** 3);
  const look = (i: number, j: number, k: number) => {
    const d = all.map((n) => distance(n, (i + 0.5) * side - reach, (j + 0.5) * side - reach, (k + 0.5) * side - reach)), limit = [...d].sort((a, b) => a - b)[min(rank, count) - 1]! + slack;
    return all.filter((n) => d[n]! <= limit);
  };
  return (x, y, z) => {
    const i = floor((x + reach) / side), j = floor((y + reach) / side), k = floor((z + reach) / side);
    return i < 0 || j < 0 || k < 0 || i >= cells || j >= cells || k >= cells ? all : (known[(i * cells + j) * cells + k] ??= look(i, j, k));
  };
}

export function solid(make: Solid): Subject {
  const { map, bound, unit } = make, yaw = make.yaw ?? 0, pitch = make.pitch ?? 0, roll = make.roll ?? 0;
  const F: V3 = [-sin(yaw) * cos(pitch), -sin(pitch), -cos(yaw) * cos(pitch)];
  let R: V3 = [cos(yaw), 0, -sin(yaw)], U: V3 = [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)];
  if (roll) {
    const c = cos(roll), s = sin(roll);
    [R, U] = [R.map((v, i) => v * c + U[i]! * s) as V3, U.map((v, i) => v * c - R[i]! * s) as V3];
  }
  const lc = make.light ?? [-0.55, 0.75, 0.6];
  let L = [0, 1, 2].map((i) => R[i]! * lc[0]! + U[i]! * lc[1]! - F[i]! * lc[2]!) as V3;
  const long = hypot(...L); L = L.map((v) => v / long) as V3;
  const O = make.centre ?? [0, 0, 0], P = make.floor, stride = make.stride ?? 0.85, gamma = make.gamma ?? 1.25, mats = make.materials ?? [{}];
  const reach = P ? (make.reach ?? bound * 1.7) : bound;
  const facing = P ? F[0] * P[0] + F[1] * P[1] + F[2] * P[2] : 0;

  /* A coarse map of the room around the solid. Each cell knows a distance that is certainly free, so rays cross open space without asking the solid itself. */
  const cells = 44, span = bound * 1.04, cell = (2 * span) / cells;
  let room: Float32Array | undefined;
  const survey = () => {
    room = new Float32Array(cells ** 3);
    const at = (i: number, axis: 0 | 1 | 2) => O[axis] - span + (i + 0.5) * cell;
    for (let i = 0, n = 0; i < cells; i++) for (let j = 0; j < cells; j++) for (let q = 0; q < cells; q++) room[n++] = map(at(i, 0), at(j, 1), at(q, 2)) * stride - 0.867 * cell;
  };
  const free = (x: number, y: number, z: number) => {
    const p = x - O[0], q = y - O[1], r = z - O[2], i = floor((p + span) / cell), j = floor((q + span) / cell), k = floor((r + span) / cell);
    return i < 0 || j < 0 || k < 0 || i >= cells || j >= cells || k >= cells ? sqrt(p * p + q * q + r * r) - bound : room![(i * cells + j) * cells + k]!;
  };

  const shadow = (x: number, y: number, z: number) => {
    let t = 0.03 * bound * 0.5, lit = 1;
    for (let k = 0; k < 60; k++) {
      const X = x + L[0] * t, Y = y + L[1] * t, Z = z + L[2] * t, open = free(X, Y, Z);
      // Beyond this distance the solid can no longer dim the light further.
      if (open > 0.4 * cell && 11 * open > lit * t) t += open;
      else {
        const d = map(X, Y, Z);
        if (d < 0.0012 * bound) return 0;
        lit = min(lit, (11 * d) / t);
        t += max(d * stride, 0.008 * bound);
      }
      if (t > bound * 2.4) break;
    }
    return lit;
  };

  return (f, at, ss = 2) => {
    const k = at.size / unit; // pixels per solid unit
    const s = windowOf(f, at.x - reach * k - 2, at.y - reach * k - 2, at.x + reach * k + 2, at.y + reach * k + 2, ss);
    const W = widthOf(s), H = heightOf(s), { tone, v, w2, id } = s, done = new Uint8Array(W * H), near = new Uint8Array(W * H);
    const eps = 0.0011 * bound, e = 0.0022 * bound, far = max(0.4 * cell, 7.5 / (k * ss));
    if (!room) survey();

    const sample = (X: number, Y: number) => {
      const i = Y * W + X;
      if (done[i] === 1) return;
      done[i] = 1;
      const a = (s.x + (X + 0.5) / ss - at.x) / k, b = -(s.y + (Y + 0.5) / ss - at.y) / k, rr = a * a + b * b;
      const bx = O[0] + R[0] * a + U[0] * b, by = O[1] + R[1] * a + U[1] * b, bz = O[2] + R[2] * a + U[2] * b;
      let tp = 1e9;
      if (P) tp = (P[3] - (bx * P[0] + by * P[1] + bz * P[2])) / facing;
      let hit = false, x = 0, y = 0, z = 0, closest = 1e9;
      if (rr < bound * bound) {
        const half = sqrt(bound * bound - rr), end = min(half, tp);
        let t = -half;
        for (let step = 0; step < 240 && t < end; step++) {
          x = bx + F[0] * t; y = by + F[1] * t; z = bz + F[2] * t;
          const open = free(x, y, z);
          if (open > far) { t += open; continue; }
          const d = map(x, y, z);
          if (d < eps) { hit = true; break; }
          if (d < closest) closest = d;
          t += d * stride;
        }
      }
      near[i] = !hit && closest * k * ss < 7 ? 1 : 0;
      if (hit) {
        map(x, y, z);
        const m = mats[MAT] ?? mats[0]!, part = PART, matId = MAT;
        const d1 = map(x + e, y - e, z - e), d2 = map(x - e, y - e, z + e), d3 = map(x - e, y + e, z - e), d4 = map(x + e, y + e, z + e);
        let nx = d1 - d2 - d3 + d4, ny = -d1 - d2 + d3 + d4, nz = -d1 + d2 - d3 + d4;
        const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const face = max(0, nx * L[0] + ny * L[1] + nz * L[2]), off = 0.012 * bound;
        const lit = face > 0 ? shadow(x + nx * off, y + ny * off, z + nz * off) : 1;
        const gap = 0.07 * bound, open = clamp((map(x + nx * gap, y + ny * gap, z + nz * gap) / gap) * 0.6 + 0.4);
        const rim = 0.12 * max(0, 1 + (nx * F[0] + ny * F[1] + nz * F[2])) ** 2;
        const light = (0.13 + 0.87 * face * (0.12 + 0.88 * lit)) * open - rim;
        tone[i] = clamp(clamp(1 - light) ** gamma * (m.gain ?? 1) + (m.dark ?? 0), 0.001, 1);
        v[i] = m.v ? m.v(x, y, z, nx, ny, nz) : abs(ny) > 0.75 ? x : y;
        w2[i] = (X * 0.71 + Y * 0.43) / (ss * k);
        let tag = matId * 1000 + part + 1;
        if (make.crease) tag += 100000 * (((Math.round(nx * 2) + 3) * 7 + Math.round(ny * 2) + 3) * 7 + Math.round(nz * 2) + 3);
        id[i] = tag;
      } else if (P && tp < 1e8 && rr < reach * reach) {
        x = bx + F[0] * tp; y = by + F[1] * tp; z = bz + F[2] * tp;
        const lit = shadow(x + L[0] * 0.004, y + L[1] * 0.004, z + L[2] * 0.004);
        const fade = clamp((reach * reach - rr) / (reach * reach * 0.12));
        tone[i] = clamp((1 - lit - 0.3) / 0.7) * 0.62 * fade;
        v[i] = (X * 0.86 + Y * 0.36) / (ss * k);
        w2[i] = (X * 0.4 - Y * 0.9) / (ss * k);
        id[i] = tone[i]! > 0.05 ? -1 : 0;
      }
    };

    /* Sample sparsely, and look closer only where neighbours disagree. */
    const fillCell = (x0: number, y0: number, size: number) => {
      const x1 = x0 + size, y1 = y0 + size, a = y0 * W + x0, b = y0 * W + x1, c = y1 * W + x0, d = y1 * W + x1;
      const same = id[a] === id[b] && id[a] === id[c] && id[a] === id[d] && !near[a] && !near[b] && !near[c] && !near[d];
      if (same) {
        if (id[a] === 0 && tone[a] === 0 && tone[b] === 0 && tone[c] === 0 && tone[d] === 0) return;
        const lo = min(tone[a]!, tone[b]!, tone[c]!, tone[d]!), hi = max(tone[a]!, tone[b]!, tone[c]!, tone[d]!);
        const vlo = min(v[a]!, v[b]!, v[c]!, v[d]!), vhi = max(v[a]!, v[b]!, v[c]!, v[d]!);
        if (hi - lo < 0.09 && vhi - vlo < 0.12 * bound) {
          for (let j = 0; j <= size; j++) for (let i = 0; i <= size; i++) {
            const q = (y0 + j) * W + x0 + i;
            if (done[q]) continue;
            const p = i / size, r = j / size, A = (1 - p) * (1 - r), B = p * (1 - r), C = (1 - p) * r, E = p * r;
            tone[q] = tone[a]! * A + tone[b]! * B + tone[c]! * C + tone[d]! * E;
            v[q] = v[a]! * A + v[b]! * B + v[c]! * C + v[d]! * E;
            w2[q] = w2[a]! * A + w2[b]! * B + w2[c]! * C + w2[d]! * E;
            id[q] = id[a]!;
            done[q] = 2;
          }
          return;
        }
      }
      if (size === 1) return;
      const m = size >> 1;
      for (const [i, j] of [[m, 0], [0, m], [m, m], [size, m], [m, size]] as const) sample(x0 + i, y0 + j);
      fillCell(x0, y0, m); fillCell(x0 + m, y0, m); fillCell(x0, y0 + m, m); fillCell(x0 + m, y0 + m, m);
    };
    const G = 4, last = (q: number, len: number) => min(q, len - 1);
    for (let y = 0; y < H - 1; y += G) for (let x = 0; x < W - 1; x += G) {
      if (x + G < W && y + G < H) {
        sample(x, y); sample(x + G, y); sample(x, y + G); sample(x + G, y + G);
        fillCell(x, y, G);
      } else for (let j = y; j <= last(y + G, H); j++) for (let i = x; i <= last(x + G, W); i++) sample(i, j);
    }
    return s;
  };
}

/* ── Formulas: a surface given point by point ──────────────────────── */

export interface Point { tone: number; v: number; w: number; id: number }
/** `fn` gets coordinates in units of the subject, y up, and fills in a point. Leave id at 0 for nothing. */
export function formula(fn: (x: number, y: number, p: Point) => void, extent: [number, number] = [1.05, 1.05]): Subject {
  return (f, at, ss = 2) => {
    const s = windowOf(f, at.x - extent[0] * at.size, at.y - extent[1] * at.size, at.x + extent[0] * at.size, at.y + extent[1] * at.size, ss);
    const W = widthOf(s), H = heightOf(s), p: Point = { tone: 0, v: 0, w: 0, id: 0 };
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      const x = (s.x + (X + 0.5) / ss - at.x) / at.size, y = -(s.y + (Y + 0.5) / ss - at.y) / at.size, i = Y * W + X;
      p.tone = 0; p.v = y; p.w = x; p.id = 0;
      fn(x, y, p);
      if (p.id === 0) continue;
      s.tone[i] = clamp(p.tone, 0.001, 1); s.v[i] = p.v; s.w2[i] = p.w; s.id[i] = p.id;
    }
    return s;
  };
}

/* ── Medals: low relief ruled by lines that bend over it ───────────── */

export interface Medal {
  /** Height at a point, in units with y up. Return NaN outside the piece. */
  height: (x: number, y: number) => number;
  extent?: [number, number];
  /** How far the ruled lines are pushed sideways by height. */
  bend?: number;
  /** Contrast of the modelling. */
  relief?: number;
  /** Tone of a flat area. */
  flat?: number;
}
/** Medal engravers drew coins this way: a stylus traced the relief and the ruling followed it. */
export function medal(m: Medal): Subject {
  const extent = m.extent ?? [1.03, 1.03], bend = m.bend ?? 0.9, relief = m.relief ?? 1, flat = m.flat ?? 0.3;
  return (f, at, ss = 2) => {
    const s = windowOf(f, at.x - extent[0] * at.size, at.y - extent[1] * at.size, at.x + extent[0] * at.size, at.y + extent[1] * at.size, ss);
    const W = widthOf(s), H = heightOf(s), z = new Float32Array(W * H), unit = at.size * ss;
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) z[Y * W + X] = m.height((s.x + (X + 0.5) / ss - at.x) / at.size, -(s.y + (Y + 0.5) / ss - at.y) / at.size);
    const near = (i: number, here: number) => { const q = z[i]!; return q === q ? q : here; };
    for (let Y = 1; Y < H - 1; Y++) for (let X = 1; X < W - 1; X++) {
      const i = Y * W + X, here = z[i]!;
      if (here !== here) continue;
      const gx = (near(i + 1, here) - near(i - 1, here)) * 0.5 * unit * relief, gy = (near(i + W, here) - near(i - W, here)) * 0.5 * unit * relief;
      const light = (0.36 * gx + 0.79 * gy) / sqrt(1 + gx * gx + gy * gy); // lit from the upper left
      s.tone[i] = clamp(flat - light * (light > 0 ? 0.62 : 0.95), 0.001, 1);
      s.v[i] = Y / unit + here * bend; s.w2[i] = X / unit - here * bend; s.id[i] = 1;
    }
    s.even = 1 / unit;
    return s;
  };
}

/* ── Cameos: a flat silhouette given a carved, rounded face ─────────── */

export interface Cameo {
  /** Outline as SVG path data, in units with y down, within about -1..1. */
  d?: string;
  /** Or several pieces, back to front: a material, and an SVG fragment in thousandths of a unit. */
  parts?: readonly (readonly [material: number, fragment: string])[];
  extent?: [number, number];
  /** How far in from the edge the face keeps rising, in units. */
  round?: number;
  /** How strongly the hatching bends over the face. */
  swell?: number;
  dark?: number;
}
export function cameo(c: Cameo): Subject {
  const extent = c.extent ?? [1.05, 1.05], round = c.round ?? 0.22, swell = c.swell ?? 0.5;
  return (f, at, ss = 2) => {
    const s = windowOf(f, at.x - extent[0] * at.size, at.y - extent[1] * at.size, at.x + extent[0] * at.size, at.y + extent[1] * at.size, ss);
    const W = widthOf(s), H = heightOf(s), k = at.size * ss;
    const view: [number, number, number, number] = [(s.x - at.x) / at.size, (s.y - at.y) / at.size, s.w / at.size, s.h / at.size];
    // The view box is given in thousandths so rounding never shows.
    const pieces = c.parts ?? [[0, `<g transform="scale(1000)"><path d="${c.d}"/></g>`] as const], R = round * k, L = [-0.52, -0.62, 0.59];
    pieces.forEach(([material, piece], order) => {
      const mask = raster(piece, W, H, view.map((v) => v * 1000) as typeof view);
      const inside = distance((i) => mask[i]! > 127, W, H), height = new Float32Array(W * H);
      for (let i = 0; i < height.length; i++) { const t = min(1, inside[i]! / R); height[i] = R * sqrt(1 - (1 - t) * (1 - t)); }
      const soft = blur(height, W, H, max(2, min(0.018, round * 0.4) * k));
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (mask[i]! <= 127) continue;
        const gx = (soft[i + 1]! - soft[i - 1]!) * 0.5, gy = (soft[i + W]! - soft[i - W]!) * 0.5, l = sqrt(gx * gx + gy * gy + 1);
        const face = max(0, (-gx * L[0]! - gy * L[1]! + L[2]!) / l);
        const shade = 0.9 - 0.95 * face; // below zero is the bare highlight
        s.tone[i] = shade > 0 ? clamp(shade ** 1.05 + (c.dark ?? 0), 0.001, 1) : 0.001;
        s.v[i] = (y - soft[i]! * swell) / k; s.w2[i] = (x + soft[i]! * swell) / k; s.id[i] = material * 1000 + 1 + order;
      }
    });
    s.even = 1 / k;
    return s;
  };
}

/* ── Engraving ──────────────────────────────────────────────────────── */

export interface EngraveOptions extends InkOptions {
  /** Distance between lines in page pixels. */
  pitch?: number;
  /** Outline weight in page pixels, 0 for none. */
  outline?: number;
  /** Colour behind the lines; false leaves the ground showing through. */
  body?: Hex | false;
  bodyAlpha?: number;
  /** Flat colours printed slightly off register under a material. */
  spots?: Partial<Record<number, Hex>>;
  /** Draw lit parts, rather than shaded ones, where the sheet is dark. */
  negative?: boolean;
  shadow?: boolean;
  /** Keep only parts of the surface where this is true (page pixels). */
  keep?: (x: number, y: number) => boolean;
  /** Changes the tone before it becomes line weight. */
  curve?: (tone: number, x: number, y: number) => number;
}

/** Prints a surface as swelling lines, the way tone is made on a copper plate. */
export function engrave(p: Proof, s: Surface, o: EngraveOptions = {}): void {
  const W = widthOf(s), H = heightOf(s), { ss, tone, v, w2, id } = s, line = p.f.line;
  let pitch = (o.pitch ?? 5.6 * line) * ss;
  if (s.even) { const level = Math.log2(pitch * s.even); pitch *= 2 ** (Math.round(level - 0.5) + 0.5 - level); }
  const out = (o.outline ?? 1.5 * line) * ss, ink = new Float32Array(W * H), body = new Uint8Array(p.w * p.h);
  const negative = o.negative ?? true, unit = 1 / (9 * line * ss);
  // On a dark sheet the lines are light, and enough of them would hide a part in the accent colour. A light accent is a
  // small ground of its own there, with dark lines. A deeper one gets a few light lines.
  const { accent, paper } = p.palette, deep = isDark(paper) ? paper : p.palette.ink, light = contrast(accent, deep) > 5, hot = new Set(Object.entries(o.spots ?? {}).filter(([, color]) => color === accent).map(([material]) => Number(material)));
  let second: Float32Array | undefined;
  const mark = (B: Float32Array, i: number, d: number, scale: number) => {
    if (d <= 0) return 0;
    const here = id[i], gx = id[i + 1] === here ? B[i + 1]! - B[i]! : B[i]! - B[i - 1]!, gy = i + W < id.length && id[i + W] === here ? B[i + W]! - B[i]! : i >= W ? B[i]! - B[i - W]! : 0;
    const g = sqrt(gx * gx + gy * gy);
    if (!(g > 1e-9) || g > 1) return 0;
    // Halve or double the count of lines so their spacing stays near the pitch.
    const level = Math.log2(pitch * scale * g), whole = floor(level), width = (pitch * scale) / 2 ** (level - whole);
    const q = B[i]! * 2 ** -whole, wave = abs(q - floor(q) - 0.5) * 2;
    return clamp(((d - (1 - wave)) * width) / 2 + 0.5);
  };
  for (let Y = 0; Y < H; Y++) for (let X = 1; X < W - 1; X++) {
    const i = Y * W + X, part = id[i]!;
    if (part === 0) continue;
    const x = s.x + floor(X / ss), y = s.y + floor(Y / ss), page = y * p.w + x;
    if (o.keep && !o.keep(x, y)) continue;
    const dark = negative && p.sheets[p.top[page]!]!.dark;
    let t = tone[i]!, layer: Float32Array = ink;
    if (part < 0) { if (dark || o.shadow === false) continue; } else {
      body[page] = 255;
      if (o.curve) t = o.curve(t, x, y);
      if (dark && hot.has(materialOf(part))) { if (light) { t *= 0.7; layer = second ??= new Float32Array(W * H); } else t = 0.55 - 0.5 * t; } else if (dark) t = 1 - t;
    }
    t += (noise(X * unit, Y * unit) - 0.5) * 0.05;
    let a = t > 0.07 ? mark(v, i, min(1, t * 0.92), 1) : 0;
    if (t > 0.52) a = max(a, mark(w2, i, (t - 0.52) * 1.05, 1.1));
    if (t > 0.94) a = max(a, 0.96);
    layer[i] = a;
  }
  if (out > 0) {
    const r = max(1, Math.round(out / 2)), solidId = (i: number) => (id[i]! > 0 ? id[i]! : 0);
    for (let Y = r; Y < H - r; Y++) for (let X = r; X < W - r; X++) {
      const i = Y * W + X, a = solidId(i);
      if (a === solidId(i + r) && a === solidId(i - r) && a === solidId(i + r * W) && a === solidId(i - r * W)) continue;
      if (o.keep && !o.keep(s.x + floor(X / ss), s.y + floor(Y / ss))) continue;
      ink[i] = 1;
    }
  }
  const { body: own } = o;
  if (own !== false) {
    p.sheets.forEach((sheet, k) => {
      const color = own ?? (sheet.dark && negative ? sheet.color : p.tint(p.palette.paper === sheet.color || !sheet.dark ? '#FBF7EC' : p.palette.paper, sheet.color, 0.12));
      p.print(body, { color, only: k, tooth: 0, alpha: o.bodyAlpha ?? 0.94 });
    });
  }
  for (const [material, color] of Object.entries(o.spots ?? {})) {
    const cover = new Uint8Array(p.w * p.h);
    for (let Y = 0; Y < H; Y += ss) for (let X = 0; X < W; X += ss) {
      const a = id[Y * W + X]!;
      if (a > 0 && materialOf(a) === Number(material)) {
        const x = s.x + X / ss, y = s.y + Y / ss;
        if (!o.keep || o.keep(x, y)) cover[y * p.w + x] = 255;
      }
    }
    p.print(cover, { color: color!, tooth: 0.5, shift: [2.2 * line, 1.6 * line] });
  }
  if (second) p.print(shrink(p, s, second), { ...o, color: deep });
  p.print(shrink(p, s, ink), o);
}

/** Averages a supersampled layer down to page coverage. */
export function shrink(p: Proof, s: Surface, layer: Float32Array): Uint8Array {
  const W = widthOf(s), { ss } = s, out = new Uint8Array(p.w * p.h), k = 255 / (ss * ss);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    let sum = 0;
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) sum += layer[(y * ss + j) * W + x * ss + i]!;
    if (sum > 0) out[(y + s.y) * p.w + x + s.x] = min(255, sum * k);
  }
  return out;
}

/** Reads a surface's tone at a page position: 0 bright, 1 dark, or -1 outside the subject. */
export function toneAt(s: Surface): (x: number, y: number) => number {
  const W = widthOf(s), H = heightOf(s);
  return (x, y) => {
    const X = floor((x - s.x) * s.ss), Y = floor((y - s.y) * s.ss);
    if (X < 0 || Y < 0 || X >= W || Y >= H) return -1;
    const i = Y * W + X;
    return s.id[i]! > 0 ? s.tone[i]! : -1;
  };
}

/** Flat coverage of a subject, without its shadow. */
export function silhouette(p: Proof, s: Surface): Uint8Array {
  const layer = new Float32Array(s.id.length);
  for (let i = 0; i < layer.length; i++) layer[i] = s.id[i]! > 0 ? 1 : 0;
  return shrink(p, s, layer);
}

/* ── Placing a subject ──────────────────────────────────────────────── */

/**
 * The room a subject takes up, in its own units from its centre, y down.
 * `mark` is a point in the middle of its accent part, if it has one, and `share`
 * is how much of the subject that part covers. `look` is the point to draw
 * attention to: the mark, or else a spot that is certainly on the subject.
 */
export interface Extent { left: number; top: number; right: number; bottom: number; mark?: Pt; look: Pt; share: number }
const extents = new WeakMap<Subject, Extent>();
const SCOUT: Frame = { id: 'square', w: 420, h: 420, line: 1, min: 420, wide: false };
const NEAR = [[-4, 0], [4, 0], [0, -4], [0, 4]] as const;
/** Measured from a small rough drawing, so no subject has to state its own size. */
export function extentOf(subject: Subject): Extent {
  const known = extents.get(subject);
  if (known) return known;
  const size = 105, s = subject(SCOUT, { x: 210, y: 210, size }, 1), W = widthOf(s), H = heightOf(s);
  let left = 1e9, top = 1e9, right = -1e9, bottom = -1e9, mx = 0, my = 0, count = 0, whole = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const id = s.id[y * W + x]!;
    if (id <= 0) continue;
    whole++; left = min(left, x); right = max(right, x + 1); top = min(top, y); bottom = max(bottom, y + 1);
    if (materialOf(id) === 2) { mx += x + 0.5; my += y + 0.5; count++; }
  }
  const at = (v: number, o: number) => (v + o - 210) / size;
  const out: Extent = { left: at(left, s.x), top: at(top, s.y), right: at(right, s.x), bottom: at(bottom, s.y), look: [0, 0], share: count / whole };
  // The middle of the marked part, or a place right of the subject's middle and above it. Either is moved to the nearest
  // point that lies on the thing itself, where it has some width: the middle of an arc is not on the arc.
  const marked = count > 3, on = (x: number, y: number) => { const id = s.id[y * W + x]!; return id > 0 && (!marked || materialOf(id) === 2); };
  const [wx, wy] = marked ? [mx / count, my / count] : [left + (right - left) * 0.6, top + (bottom - top) * 0.36];
  if (marked && on(floor(wx), floor(wy))) out.look = [at(wx, s.x), at(wy, s.y)];
  else for (let y = top, best = 1e9; y < bottom; y++) for (let x = left; x < right; x++) {
    if (!on(x, y)) continue;
    const d = hypot(x - wx, y - wy) + (NEAR.every(([i, j]) => on(x + i, y + j)) ? 0 : marked ? 6 : 200);
    if (d < best) { best = d; out.look = [at(x + 0.5, s.x), at(y + 0.5, s.y)]; }
  }
  if (marked) out.mark = out.look;
  extents.set(subject, out);
  return out;
}
export const materialOf = (id: number) => floor(((id - 1) % 100000) / 1000);

/** The largest a subject can be inside a rectangle. `hold` is where it rests in any room left over. */
export function fit(subject: Subject, x: number, y: number, w: number, h: number, hold: Pt = [0.5, 0.5]): Place {
  const e = extentOf(subject), wide = e.right - e.left, tall = e.bottom - e.top, size = min(w / wide, h / tall);
  return { size, x: x + (w - wide * size) * hold[0] - e.left * size, y: y + (h - tall * size) * hold[1] - e.top * size };
}

/** Moves points from subject units (y down) to the page. */
export const onto = (at: Place, pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [at.x + x * at.size, at.y + y * at.size]);
