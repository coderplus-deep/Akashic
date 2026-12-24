import { type Subject, begin, box, candidates, disc, drum, hoop, hypot, nearest, put, rod, solid } from '../relief.ts';
import { type Rand, fbm, noise } from '../seed.ts';

/**
 * Solid subjects, each a few lines of geometry. Materials mean the same thing
 * everywhere: 0 is the object, 1 takes the palette's second colour, 2 takes the
 * accent and marks the part that carries the idea, 3 is simply dark.
 */
export type Make = (r: Rand) => Subject;

const { abs, atan2, cos, exp, floor, max, min, PI, round, sin, sqrt } = Math;
const TAU = PI * 2;
const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Position within a repeating cell of width 1, from -0.5 to 0.5. */
const cell = (x: number) => x - floor(x + 0.5);
const DARK = { dark: 0.62 }, GLOW = { gain: 0.3 };
const upright = (x: number, y: number, _z: number, _nx: number, ny: number) => (abs(ny) > 0.7 ? x : y);
/** Hatching that runs round a turned shape and across its flat ends. */
const round3 = (x: number, y: number, z: number, _nx: number, ny: number) => (abs(ny) > 0.8 ? x + z * 0.3 : y);

/** Radius of a turned shape from a few [height, radius] points, eased between them. */
function turned(points: readonly (readonly [number, number])[]): (y: number) => number {
  return (y) => {
    if (y <= points[0]![0]) return points[0]![1];
    for (let i = 1; i < points.length; i++) {
      const [b, rb] = points[i]!, [a, ra] = points[i - 1]!;
      if (y <= b) return mix(ra, rb, ease(a, b, y));
    }
    return points[points.length - 1]![1];
  };
}

/* ── Mathematics ────────────────────────────────────────────────────── */

/** Drawing compasses over the circle they have just closed. */
export const compass: Make = (r) => {
  const open = r.range(0.62, 0.82), a = [-open, -1.05] as const, b = [open * 0.8, -0.98] as const, h = [0.04, 0.86] as const, ring = hypot(b[0] - a[0], b[1] - a[1]);
  const leg = (x: number, y: number, z: number, q: readonly [number, number], s: number) => {
    const at = (t: number) => [mix(h[0], q[0], t), mix(h[1], q[1], t)] as const, m = at(0.62), n = at(0.68), k = at(0.86);
    const nx = h[1] - q[1], ny = q[0] - h[0], l = hypot(nx, ny), o = s * 0.05;
    put(rod(x, y, z * 0.9, h[0] + (nx / l) * o, h[1] + (ny / l) * o, 0, m[0], m[1], 0, 0.1, 0.08), 0, s + 2);
    put(rod(x, y, z, m[0], m[1], 0, n[0], n[1], 0, 0.11), 1, s + 2);
    put(rod(x, y, z, n[0], n[1], 0, k[0], k[1], 0, 0.065, 0.05), 0, s + 8);
    put(rod(x, y, z, k[0], k[1], 0, q[0], q[1], -0.1, s > 0 ? 0.055 : 0.03, 0.005), s > 0 ? 3 : 1, s + 2);
  };
  return solid({
    bound: 2.5, unit: 1.5, floor: [0, 0, 1, -0.2], reach: 2.5, light: [-0.7, 0.55, 0.75], stride: 0.8,
    materials: [{ v: (_x, y) => y }, { v: (x, y) => x * 0.8 + y, dark: 0.08 }, GLOW, { v: (x, y) => y - x, dark: 0.3 }],
    map(x, y, z) {
      begin();
      leg(x, y, z, a, -1); leg(x, y, z, b, 1);
      put(disc(x - h[0], y - h[1], z, 0.21, 0.1) - 0.015, 1, 1);
      put(disc(x - h[0], y - h[1], z - 0.12, 0.085, 0.05), 0, 5);
      put(rod(x, y, z, h[0], h[1] + 0.18, 0, h[0], h[1] + 0.5, 0, 0.055), 0, 7);
      for (let i = 0; i < 3; i++) put(rod(x, y, z, h[0], h[1] + 0.27 + i * 0.09, 0, h[0], h[1] + 0.272 + i * 0.09, 0, 0.075), 1, 9 + i);
      const t = atan2(y - a[1], x - a[0]);
      if (t > -0.55 && t < PI * 0.93) put(max(abs(hypot(x - a[0], y - a[1]) - ring) - 0.021, abs(z + 0.19) - 0.012), 2, 20);
      return nearest();
    },
  });
};

/** A dodecahedron open on every face, with a ball loose inside. */
export const polyhedron: Make = (r) => {
  const phi = (1 + sqrt(5)) / 2, long = hypot(1, phi), A = 1 / long, B = phi / long, spin = r.range(0.2, 0.9), c = cos(spin), q = sin(spin);
  return solid({
    bound: 1.6, unit: 1.2, yaw: 0.35, pitch: 0.32, crease: true, stride: 0.55, light: [-0.6, 0.8, 0.5],
    materials: [{ v: (x, y, _z, nx) => y + x * 0.35 * Math.sign(nx || 1) }, {}, { dark: -0.05 }],
    map(x0, y0, z0) {
      begin();
      const x = abs(x0 * c - z0 * q), z = abs(x0 * q + z0 * c), y = abs(y0), a = x * A + y * B, b = y * A + z * B, d = z * A + x * B;
      const first = max(a, b, d);
      let second = a + b + d - first - min(a, b, d);
      for (const other of [y * B - x * A, z * B - y * A, x * B - z * A]) if (other < first - 1e-6 && other > second) second = other;
      put(max(first - 1, 0.86 - first, (first - second - 0.17) * 0.8), 0, 0);
      put(hypot(x0, y0, z0) - 0.4, 2, 1);
      return nearest();
    },
  });
};

/** One closed thread, knotted. The seed picks the knot and a short length of it that is marked. */
export const knot: Make = (r) => {
  const [p, q, thick] = r.pick([[2, 3, 0.205], [2, 5, 0.15], [3, 4, 0.14]] as const), N = 480, pts: [number, number, number][] = [];
  for (let i = 0; i < N; i++) { const t = (i / N) * TAU; pts.push([(2 + cos(q * t)) * cos(p * t) * 0.46, (2 + cos(q * t)) * sin(p * t) * 0.46, sin(q * t) * 0.56]); }
  const from = r.range(0.1, 0.8) * N, to = from + N * 0.085, off = (i: number, x: number, y: number, z: number) => { const c = pts[i * 6]!; return hypot(x - c[0], y - c[1], z - c[2]); }, around = candidates(N / 6, off, 1.8);
  let along = 0;
  return solid({
    bound: 1.75, unit: 1.4, yaw: r.range(-0.15, 0.15), pitch: r.range(-0.2, 0.2), roll: r.range(0, 1), light: [-0.6, 0.7, 0.6],
    materials: [{ v: () => along * 0.06 }, {}, { v: () => along * 0.06, gain: 0.8 }],
    map(x, y, z) {
      begin();
      let best = 1e9, at = 0, d = 1e9;
      for (const i of around(x, y, z)) { const e = off(i, x, y, z); if (e < best) { best = e; at = i * 6; } }
      for (let j = at - 5; j <= at + 4; j++) {
        const a = pts[(j + N) % N]!, b = pts[(j + 1 + N) % N]!, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
        const h = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz));
        const e = hypot(x - a[0] - dx * h, y - a[1] - dy * h, z - a[2] - dz * h) - thick;
        if (e < d) { d = e; along = ((j + N) % N) + h; }
      }
      put(d, along > from && along < to ? 2 : 0, along > from && along < to ? 1 : 0);
      return nearest();
    },
  });
};

/** Beads on wires. One has been set apart. */
export const abacus: Make = (r) => {
  const cols = 7, gap = 0.3, digits = Array.from({ length: cols }, () => r.int(0, 9)), mark = r.int(2, 5);
  digits[mark] = 6;
  return solid({
    bound: 1.75, unit: 1.2, yaw: -0.42, pitch: 0.2, floor: [0, 1, 0, -1.02], light: [-0.55, 0.7, 0.65],
    materials: [{ v: upright }, { v: (_x, y) => y * 1.4 }, { v: (_x, y) => y * 1.4 }, DARK],
    map(x, y, z) {
      begin();
      put(max(box(x, y, z, 1.28, 0.98, 0.13), -box(x, y, z, 1.13, 0.83, 1)), 0, 0);
      put(box(x, y - 0.33, z, 1.15, 0.045, 0.1), 0, 1);
      const i = clamp(round(x / gap) + 3, 0, cols - 1), X = x - (i - 3) * gap, digit = digits[i]!;
      put(max(hypot(X, z) - 0.018, abs(y) - 0.84), 3, 2);
      const bead = (at: number, m: number, part: number) => { const Y = y - at, R = 0.135 - 0.62 * max(0, abs(Y) - 0.012); put(max(hypot(X, z) - R, abs(Y) - 0.076) * 0.75, m, part); };
      const fives = digit >= 5 ? 1 : 0, ones = digit % 5;
      bead(fives ? 0.47 : 0.72, i === mark ? 2 : 1, 10 + i);
      for (let k = 0; k < 5; k++) bead(k < ones ? 0.2 - k * 0.158 : -0.74 + (4 - k) * 0.158, 1, 20 + k);
      return nearest();
    },
  });
};

/* ── Science ────────────────────────────────────────────────────────── */

/** A lattice sphere inside a lattice sphere, after the glass skeletons of single-celled sea life. */
export const radiolarian: Make = (r) => {
  const spread = (count: number, turn: number) => Array.from({ length: count }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / count, q = sqrt(1 - y * y), a = i * 2.39996 + turn; return [q * cos(a), y, q * sin(a)] as const; });
  const pores = spread(92, 0), poresBy = candidates(92, (i, x, y, z) => hypot(x - pores[i]![0], y - pores[i]![1], z - pores[i]![2]), 1.02, { rank: 2 });
  const spines = spread(20, 0.4), spine = (i: number, x: number, y: number, z: number) => { const s = spines[i]!; return rod(x, y, z, s[0] * 0.6, s[1] * 0.6, s[2] * 0.6, s[0] * 1.98, s[1] * 1.98, s[2] * 1.98, 0.055, 0.004); }, spinesBy = candidates(20, spine, 2.1);
  const net = (x: number, y: number, z: number, l: number, R: number, thin: number, wall: number) => {
    const e = abs(l - R) - thin;
    if (e > 0.12) return e;
    let a = -1, b = -1;
    for (const i of poresBy(x / l, y / l, z / l)) { const f = pores[i]!, d = (x * f[0] + y * f[1] + z * f[2]) / l; if (d > a) { b = a; a = d; } else if (d > b) b = d; }
    return max(e, (Math.acos(clamp(b, -1, 1)) - Math.acos(clamp(a, -1, 1))) * R * 0.5 - wall);
  };
  return solid({
    bound: 2.05, unit: 1.6, yaw: r.range(0, 2), pitch: 0.3, stride: 0.7, light: [-0.6, 0.75, 0.55],
    materials: [{ v: (_x, y) => y }, { v: (x, y, z) => x + y * 0.6 + z * 0.3 }, { v: (_x, y) => y, dark: 0.12 }],
    map(x, y, z) {
      begin();
      const l = hypot(x, y, z);
      put(net(x, y, z, l, 1.18, 0.035, 0.052), 0, 0);
      put(net(x, y, z, l, 0.62, 0.03, 0.03), 2, 1);
      if (l > 0.6) for (const i of spinesBy(x, y, z)) put(spine(i, x, y, z), 0, 2);
      return nearest();
    },
  });
};

/** Two strands wound round each other, one rung marked. */
export const helix: Make = (r) => {
  const twist = 2.35, start = r.range(0, TAU), step = 0.205, turn = r.int(6, 9), R = 0.5;
  // The marked rung is one of those that face the reader, not one seen end on.
  const wide = (i: number) => abs(cos(start + (i * step - 1.62) * twist + 0.2)), mark = [5, 6, 7, 8, 9, 10].sort((a, b) => wide(b) - wide(a))[turn % 2]!;
  return solid({
    bound: 1.95, unit: 1.5, roll: 0.42, yaw: 0.2, light: [-0.6, 0.7, 0.6], stride: 0.75,
    materials: [{ v: (x, y, z) => y * 0.9 + atan2(z, x) * 0.05 }, { v: (x, y) => x * 0.9 + y * 0.2 }, { v: (x) => x * 0.9 }],
    map(x, y, z) {
      begin();
      const Y = clamp(y, -1.72, 1.72), a = start + Y * twist, cap = abs(y) - 1.72;
      for (const s of [0, PI]) put(max(hypot(x - R * cos(a + s), z - R * sin(a + s)) * 0.72 - 0.088, cap), 0, s ? 1 : 0);
      for (let k = -1; k <= 1; k++) {
        const i = clamp(round((y + 1.62) / step) + k, 0, 15), h = i * step - 1.62, b = start + h * twist, c = cos(b) * (R - 0.02), q = sin(b) * (R - 0.02);
        put(rod(x, y, z, c, h, q, -c, h, -q, 0.04), i === mark ? 2 : 1, 2 + i);
      }
      return nearest();
    },
  });
};

/** Rings for the sky's circles, turning about a small earth. */
export const armillary: Make = (r) => {
  const rings = [[1.22, 0, 0, 0.05], [1.1, 0.41, r.range(-0.4, 0.4), 0.075], [1.02, PI / 2, r.range(0.3, 1.3), 0.03], [0.96, PI / 2, r.range(1.7, 2.7), 0.03], [0.84, r.range(-0.7, -0.35), 0.3, 0.035]] as const;
  const frames = rings.map(([R, tilt, turn, wide]) => ({ R, wide, n: [sin(tilt) * cos(turn), cos(tilt), sin(tilt) * sin(turn)] as const }));
  return solid({
    bound: 2.15, unit: 1.75, centre: [0, -0.35, 0], yaw: 0.35, pitch: 0.24, light: [-0.6, 0.75, 0.55], stride: 0.8,
    materials: [{ v: (x, y, z) => y + x * 0.25 + z * 0.1 }, { v: (x, y) => x * 0.5 + y }, { v: (_x, y) => y }, DARK],
    map(x, y, z) {
      begin();
      frames.forEach(({ R, wide, n }, i) => {
        const h = x * n[0] + y * n[1] + z * n[2], l = sqrt(max(0, x * x + y * y + z * z - h * h));
        put(max(abs(l - R) - 0.016, abs(h) - wide) - 0.006, i === 1 ? 1 : 0, i);
      });
      put(rod(x, y, z, 0.34, 1.28, 0, -0.34, -1.28, 0, 0.018), 3, 8);
      put(hypot(x, y, z) - 0.2, 2, 9);
      const l = hypot(x, z);
      put(max(abs(hypot(x, y) - 1.34) - 0.022, y + 0.55, abs(z) - 0.06) - 0.008, 0, 10); // cradle
      put(max(l - (0.055 + 0.035 * cos(y * 21) ** 2), abs(y + 1.62) - 0.28), 0, 11);
      put(drum(x, y + 1.95, z, 0.52 - 0.25 * ease(-2.0, -1.86, y), 0.08) * 0.8, 0, 12);
      return nearest();
    },
  });
};

/** Five balls on strings. What one end does, the other end feels. */
export const cradle: Make = (r) => {
  const lift = r.range(0.62, 0.8), R = 0.205, drop = 1.32, top = 0.92, balls = [0, 1, 2, 3, 4].map((i) => { const a = i === 4 ? lift : 0, X = (i - 2) * R * 2.01; return [X + sin(a) * drop, top - cos(a) * drop, X] as const; });
  return solid({
    bound: 1.95, unit: 1.35, yaw: -0.38, pitch: 0.2, floor: [0, 1, 0, -0.93], light: [-0.6, 0.72, 0.55],
    materials: [{ v: upright }, { v: (_x, y) => y }, { v: (_x, y) => y }, DARK],
    map(x, y, z) {
      begin();
      const X = abs(x), Z = abs(z);
      put(rod(X, y, Z, 0, top, 0.44, 1.02, top, 0.44, 0.032), 0, 1);
      put(rod(X, y, Z, 1.02, top, 0.44, 1.02, -0.8, 0.44, 0.032), 0, 2);
      put(box(x, y + 0.86, z, 1.2, 0.07, 0.6) - 0.01, 0, 3);
      balls.forEach((b, i) => {
        put(hypot(x - b[0], y - b[1], z) - R, i === 4 ? 2 : 1, 10 + i);
        put(rod(x, y, Z, b[2], top, 0.44, b[0], b[1] + R * 0.8, 0, 0.007), 3, 20 + i);
      });
      return nearest();
    },
  });
};

/** A cut block of land: ridges on top, layers down the side. */
export const strata: Make = (r) => {
  const salt = r.range(0, 90), N = 220, height = new Float32Array((N + 1) * (N + 1)), peak = [r.range(-0.35, 0.1), r.range(-0.4, -0.1)] as const;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = (i / N) * 2 - 1, z = (j / N) * 2 - 1, away = hypot(x - peak[0], z - peak[1]);
    let ridge = 0, size = 0.5, f = 1.35;
    for (let k = 0; k < 5; k++) { ridge += size * (1 - abs(noise(x * f + salt, z * f + salt * 0.7) * 2 - 1)); size *= 0.48; f *= 2.05; }
    height[j * (N + 1) + i] = -0.32 + 1.15 * ridge * ridge * exp(-away * away * 1.25) + 0.12 * ridge;
  }
  const at = (x: number, z: number) => {
    const u = clamp((x + 1) / 2) * N, w = clamp((z + 1) / 2) * N, i = min(N - 1, floor(u)), j = min(N - 1, floor(w)), a = u - i, b = w - j, k = j * (N + 1) + i;
    return (height[k]! * (1 - a) + height[k + 1]! * a) * (1 - b) + (height[k + N + 1]! * (1 - a) + height[k + N + 2]! * a) * b;
  };
  const layer = (x: number, y: number, z: number) => y + 0.1 * sin(x * 2.1 + z * 1.7 + salt) + 0.05 * sin(x * 5 + salt);
  return solid({
    bound: 1.75, unit: 1.35, yaw: 0.62, pitch: 0.5, stride: 0.62, light: [-0.7, 0.55, 0.45], gamma: 1.05, crease: false,
    materials: [{ v: (_x, y) => y * 1.6 }, { v: (x, y, z) => layer(x, y, z), dark: 0.08 }, { v: (x, y, z) => layer(x, y, z) }],
    map(x, y, z) {
      begin();
      const side = max(abs(x) - 1, abs(z) - 1), top = (y - at(x, z)) * 0.62, d = max(top, side, -0.92 - y);
      const seam = layer(x, y, z);
      put(d, top >= side ? 0 : seam > -0.66 && seam < -0.58 ? 2 : 1, top >= side ? 0 : 1 + floor((seam + 2) * 7));
      return nearest();
    },
  });
};

/** Ice, with the greater part of it below the waterline. */
export const iceberg: Make = (r) => {
  const planes = (count: number, low: number, high: number) => Array.from({ length: count }, (_, i) => { const y = r.range(low, high), a = (i / count) * TAU * 3 + r.range(0, 0.9), q = sqrt(max(0, 1 - y * y)); return [q * cos(a), y, q * sin(a), r.range(0.82, 1.05)] as const; });
  const above = planes(13, 0.05, 0.75), spur = planes(9, 0.1, 0.8), below = planes(20, -0.9, 0.15), LINE = 0.42;
  const hull = (list: typeof above, x: number, y: number, z: number) => { let d = -9; for (const p of list) d = max(d, x * p[0] + y * p[1] + z * p[2] - p[3]); return d; };
  return solid({
    bound: 2.05, unit: 1.6, centre: [0, 0.1, 0], pitch: 0.1, yaw: r.range(0, 1), crease: true, stride: 0.6, light: [-0.62, 0.5, 0.65], gamma: 1.1,
    materials: [{ v: (x, y) => y + x * 0.4 }, { v: (x, y) => y - x * 0.2, dark: 0.12, gain: 0.62 }, GLOW],
    map(x, y, z) {
      begin();
      put(max(hull(above, (x + 0.12) / 0.62, (y - LINE) / 1.05, z / 0.6) * 0.6, LINE - y), 0, 0);
      put(max(hull(spur, (x - 0.42) / 0.4, (y - LINE) / 0.58, z / 0.42) * 0.4, LINE - y), 0, 1);
      put(max(hull(below, x / 1.12, (y - LINE + 0.15) / 1.42, z / 0.95) * 0.95, y - LINE), 1, 2);
      put(max(abs(hypot(x, z * 1.2) - 1.52) - 0.012, abs(y - LINE) - 0.008), 2, 3);
      return nearest();
    },
  });
};

/* ── Technology ─────────────────────────────────────────────────────── */

/** A train of wheels. Turn one and the marked one turns too. */
export const gears: Make = (r) => {
  interface Gear { x: number; y: number; n: number; R: number; phase: number; m: number; spokes: number }
  const all: Gear[] = [], pitch = 0.047;
  const add = (x: number, y: number, n: number, phase: number, m: number, spokes: number) => { all.push({ x, y, n, R: n * pitch, phase, m, spokes }); return all[all.length - 1]!; };
  const mesh = (g: Gear, angle: number, n: number, m: number, spokes: number) => { const R = n * pitch, d = g.R + R; return add(g.x + d * cos(angle), g.y + d * sin(angle), n, angle + PI - PI / n + ((angle - g.phase) * g.n) / n, m, spokes); };
  const jitter = () => r.range(-0.2, 0.2), first = add(-0.45, 0.35, 28, 0, 0, 6), second = mesh(first, -0.75 + jitter(), 16, 2, 5);
  mesh(second, -2.2 + jitter(), 22, 0, 5); mesh(first, 0.95 + jitter(), 12, 1, 0);
  const mid = (k: 'x' | 'y') => (min(...all.map((g) => g[k] - g.R)) + max(...all.map((g) => g[k] + g.R))) / 2, centre: [number, number, number] = [mid('x'), mid('y'), 0], bound = 0.25 + max(...all.map((g) => hypot(g.x - centre[0], g.y - centre[1]) + g.R));
  return solid({
    bound, centre, unit: 2.2, floor: [0, 0, 1, -0.3], reach: bound, stride: 0.75, light: [-0.62, 0.66, 0.62],
    materials: [{ v: (x, y, z, _nx, _ny, nz) => (nz > 0.7 ? y : z) + x * 0.2, dark: 0.06 }, { v: (x, y, z, _nx, _ny, nz) => (nz > 0.7 ? x * 0.8 - y : z + x * 0.2) }, { v: (x, y, z, _nx, _ny, nz) => (nz > 0.7 ? x * 0.8 - y : z + x * 0.2) }, DARK],
    map(x, y, z) {
      begin();
      all.forEach((g, i) => {
        const dx = x - g.x, dy = y - g.y, l = hypot(dx, dy);
        if (l - g.R - 0.12 > 0.5) { put(l - g.R - 0.12, g.m, i); return; }
        const t = atan2(dy, dx) - g.phase, inner = g.R * 0.76, hub = 0.17;
        let q = l - (g.R + clamp(cos(t * g.n) * 1.7, -1, 1) * 0.048);
        if (g.spokes) { const s = (cell((t * g.spokes) / TAU) * TAU) / g.spokes; q = max(q, -max(l - inner, hub - l, 0.055 + 0.03 * (1 - l / inner) - abs(sin(s)) * l)); }
        put(max(q * 0.8, abs(z) - 0.085), g.m, i);
        put(max(abs(l - inner - 0.03) - 0.02, abs(z) - 0.11), g.m, i + 10);
        put(disc(dx, dy, z, hub, 0.15), g.m === 0 ? 1 : 0, i + 20);
        put(disc(dx, dy, z, 0.06, 0.2), 3, i + 30);
      });
      return nearest();
    },
  });
};

/** A thermionic valve: plates, grid and heater in an evacuated bulb. */
const PINS = Array.from({ length: 8 }, (_, i) => { const a = (i * TAU) / 8 + 0.2; return [0.46 * cos(a), 0.46 * sin(a)] as const; });
export const valve: Make = () => solid({
  bound: 2.5, unit: 1.9, centre: [0, -0.1, 0], yaw: 0.4, pitch: 0.16, light: [-0.7, 0.55, 0.6], stride: 0.8,
  materials: [{ v: (x, y, _z, _nx, ny) => (ny > 0.7 ? x : y), dark: 0.2 }, { v: (x, y, _z, _nx, ny) => (abs(ny) > 0.7 ? x : y) }, { v: (_x, y) => y, gain: 0.7 }, { v: (x, y) => y + x * 0.5, dark: 0.15 }, { v: (_x, y) => y, dark: 0.04 }],
  map(x, y, z) {
    begin();
    const l = hypot(x, z);
    put(drum(x, y + 1.55, z, 0.72, 0.34) - 0.03, 0, 0); put(drum(x, y + 1.2, z, 0.62, 0.08), 0, 1);
    if (y > -1.6) put(y + 1.85, 3, 0); else PINS.forEach(([a, b], i) => put(rod(x, y, z, a, -1.9, b, a, -2.22, b, 0.05), 3, i));
    put(max(abs(l - 0.4) - 0.02, abs(y - 0.18) - 0.66, min(0.13 - abs(x * 0.92 - z * 0.39), z * 0.92 + x * 0.39)), 1, 10);
    put(hoop(x, y - 0.86, z, 0.42, 0.035), 1, 11); put(hoop(x, y + 0.5, z, 0.42, 0.035), 1, 12);
    if (l < 0.6) put(max(abs(l - 0.24) - 0.008, abs(y - 0.18) - 0.8, abs(cell(y * 9 + 0.5)) / 9 - 0.022), 3, 13);
    put(drum(x, y - 0.18, z, 0.1, 0.9), 2, 14);
    put(drum(x, y - 1.12, z, 0.5, 0.022), 3, 15); put(drum(x, y + 0.72, z, 0.5, 0.022), 3, 16);
    put(rod(abs(x), y, z, 0.47, -1.15, 0, 0.47, 1.12, 0, 0.024), 3, 17);
    // The glass is only its far wall, so that the works show through the front.
    const glass = y > 1.0 ? hypot(l, y - 1.0) - 0.86 : l - (0.86 - 0.22 * ease(-0.65, -1.1, y));
    put(max(abs(glass) - 0.012, -1.12 - y, z + 0.12), 4, 40);
    return nearest();
  },
});

/** Points and the lines between them. One point holds two groups together. */
export const network: Make = (r) => {
  const nodes: [number, number, number, number][] = [[0.08, 0.02, 0.1, 0.15]], links: [number, number][] = [];
  for (let side = -1; side <= 1; side += 2) for (let tries = 0, made = 0; made < 7 && tries < 400; tries++) {
    const a = r.range(-1.25, 1.25), d = r.range(0.62, 1.45), x = side * d * cos(a) * 1.05, y = d * sin(a) * 0.95, z = r.range(-0.4, 0.4);
    if (nodes.every((n) => hypot(n[0] - x, n[1] - y) > 0.44)) { nodes.push([x, y, z, r.range(0.075, 0.13)]); made++; }
  }
  nodes.forEach((a, i) => {
    if (!i) return;
    const near = nodes.map((b, j) => [j, hypot(a[0] - b[0], a[1] - b[1])] as const).filter(([j]) => j !== i && (j === 0 || nodes[j]![0] * a[0] > 0)).sort((p, q) => p[1] - q[1]);
    for (const [j] of near.slice(0, 3)) if (!links.some(([p, q]) => (p === i && q === j) || (p === j && q === i))) links.push([i, j]);
  });
  for (const side of [-1, 1]) { const own = nodes.map((n, j) => [j, hypot(n[0], n[1]), n[0] * side] as const).filter(([j, , s]) => j && s > 0).sort((p, q) => p[1] - q[1])[0]; if (own && !links.some(([p, q]) => (p === own[0] && q === 0) || (q === own[0] && p === 0))) links.push([own[0], 0]); }
  const n = nodes.length, part = (i: number, x: number, y: number, z: number) => {
    if (i < n) { const a = nodes[i]!; return hypot(x - a[0], y - a[1], z - a[2]) - a[3]; }
    const [a, b] = links[i - n]!, p = nodes[a]!, q = nodes[b]!;
    return rod(x, y, z, p[0], p[1], p[2], q[0], q[1], q[2], 0.022);
  }, around = candidates(n + links.length, part, 2);
  return solid({
    bound: 1.95, unit: 1.5, light: [-0.6, 0.7, 0.6],
    materials: [{ v: (_x, y) => y }, { v: (x, y) => x - y }, { v: (_x, y) => y }],
    map(x, y, z) {
      begin();
      for (const i of around(x, y, z)) put(part(i, x, y, z), i === 0 ? 2 : i < n ? 0 : 1, i);
      return nearest();
    },
  });
};

/** A key, with the cut teeth marked. */
export const key: Make = (r) => {
  const teeth = [r.range(0.06, 0.12), r.range(0.0, 0.05), r.range(0.07, 0.13)];
  return solid({
    bound: 1.75, unit: 1.35, roll: -0.72, floor: [0, 0, 1, -0.17], light: [-0.6, 0.65, 0.6], stride: 0.8,
    materials: [{ v: (_x, y) => y }, { v: (x, y) => x + y }, { v: (x) => x * 1.2 }],
    map(x, y, z) {
      begin();
      const lobe = min(hypot(x, y - 1.18), hypot(abs(x) - 0.23, y - 0.8));
      put(hypot(abs(lobe - 0.235), z) - 0.072, 0, 0);
      put(rod(x, y, z, 0, 0.5, 0, 0, -1.36, 0, 0.082, 0.074), 0, 1);
      for (const at of [0.47, 0.34, 0.24]) put(disc(x * 0.999, z, y - at, at === 0.34 ? 0.15 : 0.12, 0.036), 1, 2);
      const cut = abs(x - 0.42) < 0.4 ? teeth[clamp(floor((y + 1.24) / 0.155), 0, 2)]! : 0;
      put(max(box(x - 0.24, y + 1.0, z, 0.24, 0.235, 0.045), x - 0.48 + cut * 1.6), 2, 3);
      return nearest();
    },
  });
};

/** Links in line. One has opened. */
export const chain: Make = (r) => {
  const weak = r.pick([2, 3]), lean = r.range(-0.12, 0.12);
  return solid({
    bound: 2.2, unit: 1.6, roll: 0.62, yaw: 0.35, light: [-0.62, 0.7, 0.55], stride: 0.85,
    materials: [{ v: (_x, y) => y }, { v: (_x, y) => y }, { v: (_x, y) => y }],
    map(x, y, z) {
      begin();
      for (let i = 0; i < 6; i++) {
        const Y = y - (i - 2.5) * 0.66, turn = i % 2 ? PI / 2 : 0, a = turn + 0.35 + (i === weak ? lean : 0), X = x * cos(a) - z * sin(a), Z = x * sin(a) + z * cos(a);
        const long = max(abs(Y) - 0.22, 0), d = hypot(hypot(X, long) - 0.255, Z) - 0.088;
        put(i === weak ? max(d, 0.1 - hypot(max(0.06 - X, 0), Y * 0.9, Z * 0.4)) : d, i === weak ? 2 : i % 2 ? 1 : 0, i);
      }
      return nearest();
    },
  });
};

/* ── Economics and business ─────────────────────────────────────────── */

/** Stacks that grow faster as they go. The last coin on is the first one's doing. */
export const coins: Make = (r) => {
  const stacks = [[-1.15, 0.12, 3], [-0.18, -0.3, 6], [0.85, 0.2, 12]] as const, all: [number, number, number, number][] = [];
  for (const [x, z, n] of stacks) for (let i = 0; i < n; i++) all.push([x + r.bell() * 0.035, -1.25 + i * 0.205, z + r.bell() * 0.035, i === n - 1 && n === 12 ? 2 : i % 5 === 3 ? 1 : 0]);
  const around = candidates(all.length, (i, x, y, z) => drum(x - all[i]![0], y - all[i]![1], z - all[i]![2], 0.5, 0.088), 2.4);
  return solid({
    bound: 2.35, unit: 1.6, yaw: -0.25, pitch: 0.42, floor: [0, 1, 0, -1.35], reach: 2.35, light: [-0.75, 0.75, 0.35],
    materials: [0, 1, 2].map(() => ({ v: (x: number, _y: number, z: number, nx: number, ny: number, nz: number) => (ny > 0.6 ? x + z * 0.3 : atan2(nz, nx) * 1.2) })),
    map(x, y, z) {
      begin();
      for (const i of around(x, y, z)) {
        const c = all[i]!, dx = x - c[0], dy = y - c[1], dz = z - c[2], l = hypot(dx, dz);
        let d = drum(dx, dy, dz, 0.5, 0.088) - 0.008;
        if (d < 0.1 && dy > 0) {
          const eye = hypot(dx, dz * 2.2), ring = (abs(eye - 0.3) * eye) / (hypot(dx, dz * 4.84) + 1e-6);
          d = max(d, min(0.42 - l, dy - 0.07));
          put(min(max(ring - 0.022, abs(dy - 0.07) - 0.022), max(l - 0.1, abs(dy - 0.07) - 0.025)), c[3], 30 + i);
        }
        put(d, c[3], i);
      }
      return nearest();
    },
  });
};

/** A balance, weighing a few heavy things against many light ones. */
export const scales: Make = (r) => {
  const tilt = r.pick([-1, 1]) * r.range(0.1, 0.17), ax = 1.32 * cos(tilt), ay = 1.32 * sin(tilt), top = 1.45, drop = 1.5, pans = [[-ax, top - ay], [ax, top + ay]] as const, cords = [0.5, 2.594, 4.689].map((a) => [0.55 * cos(a), 0.55 * sin(a)] as const), ct = cos(tilt), st = sin(tilt);
  const grains = Array.from({ length: 30 }, () => { const a = r() * TAU, q = sqrt(r()) * 0.36; return [q * cos(a), (1 - q / 0.4) * 0.24 * r() + 0.02, q * sin(a)] as const; });
  return solid({
    bound: 2.65, unit: 1.95, yaw: 0.28, pitch: 0.2, floor: [0, 1, 0, -1.75], light: [-0.65, 0.75, 0.5], stride: 0.8,
    materials: [{ v: upright }, { v: (x, _y, _z, nx, ny, nz) => (ny > 0.6 ? x : atan2(nz, nx)) }, { v: (x, y) => x + y, gain: 0.8 }, DARK],
    map(x, y, z) {
      begin();
      const l = hypot(x, z), column = 0.1 + 0.05 * ease(-0.6, -1.4, y) + 0.035 * max(0, cos(y * 3.1 + 0.4)) ** 8;
      put(drum(x, y + 1.68, z, 0.72, 0.07) - 0.015, 0, 0); put(drum(x, y + 1.52, z, 0.55, 0.09) - 0.015, 0, 1);
      put(max(l - column, y - 1.5, -1.5 - y) * 0.8, 0, 2); put(hypot(x, y + 0.35, z) - 0.2, 0, 3);
      put(hypot(x, y - 1.72, z) - 0.12, 0, 5); put(rod(x, y, z, 0, 1.8, 0, 0, 2.02, 0, 0.05, 0.006), 0, 6);
      const bx = x * ct + (y - top) * st, by = (y - top) * ct - x * st;
      put(max(abs(by) - mix(0.105, 0.03, clamp(abs(bx) / 1.32)), abs(z) - 0.04, abs(bx) - 1.34), 0, 7);
      put(disc(x, y - top, z, 0.17, 0.075), 1, 8);
      pans.forEach((c, k) => {
        put(hypot(x - c[0], y - c[1], z) - 0.06, 0, 10 + k);
        const X = x - c[0], Y = y - (c[1] - drop);
        put(max(abs(hypot(X, Y - 0.28, z) - 0.62) - 0.018, Y), 0, 14 + k); put(hoop(X, Y, z, 0.555, 0.028), 0, 16 + k);
        for (const [a, b] of cords) put(rod(x, y, z, c[0], c[1], 0, c[0] + a, c[1] - drop, b, 0.012), 3, 18 + k);
        if (hypot(X, Y, z) > 0.8) return;
        if (k === 0) for (let i = 0; i < 4; i++) put(drum(X - (i % 2) * 0.03, Y + 0.24 - i * 0.115, z, 0.27, 0.05) - 0.005, 1, 30 + i);
        else for (const g of grains) put(hypot((X - g[0]) * 0.8, (Y + 0.14 - g[1]) * 1.3, z - g[2]) * 0.75 - 0.05, 2, 40);
      });
      return nearest();
    },
  });
};

/** Containers, stacked. The whole world comes in the same box. */
export const crates: Make = (r) => {
  const all: [number, number, number, number][] = [], n = 5, marked = r.int(1, 3), high = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => min(6, max(1, round((i * 0.95 + (n - 1 - j) * 0.35) * r.range(0.65, 1.2) + 0.3)))));
  // The marked crate stands clear of the ones in front of it.
  high[n - 2]![marked] = min(6, max(high[n - 3]![marked]!, high[n - 2]![marked + 1]!, high[n - 3]![marked + 1]!) + 1);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    for (let q = 0; q < high[i]![j]!; q++) all.push([(i - (n - 1) / 2) * 0.62, -1.27 + q * 0.37, (j - (n - 1) / 2) * 0.62, i === n - 2 && j === marked && q === high[i]![j]! - 1 ? 2 : r.chance(0.2) ? 1 : 0]);
  }
  const around = candidates(all.length, (i, x, y, z) => box(x - all[i]![0], y - all[i]![1], z - all[i]![2], 0.285, 0.165, 0.285), 3.1);
  return solid({
    bound: 2.75, unit: 1.85, centre: [0, -0.3, 0], yaw: -0.72, pitch: 0.5, crease: true, floor: [0, 1, 0, -1.45], reach: 2.8, light: [-0.5, 0.75, 0.55],
    materials: [0, 1, 2].map(() => ({ v: (x: number, y: number, z: number, nx: number, ny: number) => (ny > 0.7 ? x - z : abs(nx) > 0.7 ? z : y) })),
    map(x, y, z) {
      begin();
      for (const i of around(x, y, z)) {
        const b = all[i]!, dx = x - b[0], dy = y - b[1], dz = z - b[2];
        let d = box(dx, dy, dz, 0.285, 0.165, 0.285);
        if (d < 0.05) d = max(d, -max(abs(dy) - 0.1, min(max(abs(dx) - 0.225, 0.262 - abs(dz)), max(abs(dz) - 0.225, 0.262 - abs(dx)))));
        put(d, b[3], i);
      }
      return nearest();
    },
  });
};

/** A row of dominoes, falling. The last has not been told yet. */
export const dominoes: Make = (r) => {
  const n = 10, bend = r.range(0.35, 0.6), tiles = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), a = -0.55 + t * bend * 2, x = -1.5 + t * 3, z = 0.5 - 1.1 * t * t + 0.45 * t, fall = 1.12 * (1 - ease(0.12, 0.88, t));
    return { x, z, ca: cos(a), sa: sin(a), cf: cos(fall), sf: sin(fall), m: i === n - 1 ? 2 : i % 3 === 1 ? 1 : 0 };
  });
  return solid({
    bound: 2.15, unit: 1.6, yaw: 0.42, pitch: 0.36, crease: true, floor: [0, 1, 0, -0.62], reach: 2.2, light: [-0.6, 0.75, 0.5],
    materials: [0, 1, 2].map(() => ({ v: (x: number, y: number, z: number, _nx: number, ny: number) => (abs(ny) > 0.75 ? x + z : y) })),
    map(x, y, z) {
      begin();
      tiles.forEach((t, i) => {
        const dx = x - t.x, dz = z - t.z, X = dx * t.ca + dz * t.sa, Z = dz * t.ca - dx * t.sa, Y = y + 0.62;
        // Tip about the front foot.
        const u = (X - 0.06) * t.cf - Y * t.sf, w = (X - 0.06) * t.sf + Y * t.cf;
        let d = box(u + 0.06, w - 0.56, Z, 0.055, 0.55, 0.28) - 0.008;
        if (d < 0.03) d = max(d, 0.012 - hypot(max(abs(w - 0.56) - 0.0, 0), max(0, 0.062 - abs(u + 0.06))) + 0);
        put(d, t.m, i);
      });
      return nearest();
    },
  });
};

/** A house of cards, tall because nobody has breathed. */
export const cards: Make = (r) => {
  interface Card { x: number; y: number; z: number; a: number; m: number }
  const all: Card[] = [], lean = 0.3, tall = 0.42, high = cos(lean) * tall * 2, wide = sin(lean) * tall * 2;
  for (let level = 0; level < 3; level++) {
    const tents = 3 - level, y = -1.18 + level * (high + 0.035);
    for (let i = 0; i < tents; i++) { const x = (i - (tents - 1) / 2) * wide * 2; for (const s of [-1, 1]) all.push({ x: x + (s * wide) / 2, y: y + high / 2, z: r.bell() * 0.02, a: -s * lean, m: 0 }); }
    for (let i = 0; i < tents - 1; i++) all.push({ x: (i - (tents - 2) / 2) * wide * 2, y: y + high + 0.017, z: r.bell() * 0.02, a: PI / 2 + r.bell() * 0.015, m: 1 });
  }
  all.push({ x: 0.86, y: 1.02, z: 0.1, a: -1.0, m: 2 });
  const turned2 = all.map((c) => ({ ...c, c: cos(c.a), s: sin(c.a) }));
  return solid({
    bound: 2.0, unit: 1.4, yaw: -0.5, pitch: 0.16, crease: true, floor: [0, 1, 0, -1.19], reach: 2.1, light: [-0.6, 0.65, 0.6],
    materials: [{ v: (_x, y) => y }, { v: (x, _y, z) => x - z }, { v: (_x, y) => y }],
    map(x, y, z) {
      begin();
      turned2.forEach((k, i) => { const dx = x - k.x, dy = y - k.y; put(box(dx * k.c - dy * k.s, dx * k.s + dy * k.c, z - k.z, 0.012, tall, 0.33), k.m, i); });
      return nearest();
    },
  });
};

/** A works with a saw-tooth roof, two chimneys and what comes out of them. */
export const factory: Make = (r) => {
  const puffs: [number, number, number, number][] = [];
  for (const [x, z, y] of [[-0.95, -0.35, 1.05], [-0.45, -0.35, 0.78]] as const) for (let i = 0; i < 7; i++) puffs.push([x + 0.13 * i ** 1.32 + r.bell() * 0.05, y + 0.12 + i * 0.12, z + r.bell() * 0.07, 0.1 + i * 0.036 + r.range(0, 0.03)]);
  const puff = (i: number, x: number, y: number, z: number) => { const p = puffs[i]!; return hypot(x - p[0], y - p[1], z - p[2]) - p[3]; }, smoke = candidates(puffs.length, puff, 3.1);
  return solid({
    bound: 2.7, unit: 1.6, centre: [0.1, 0.35, 0], yaw: 0.52, pitch: 0.3, crease: true, floor: [0, 1, 0, -0.95], reach: 2.7, light: [-0.6, 0.65, 0.6], stride: 0.8,
    materials: [{ v: upright }, { v: (x, y) => x * 0.4 + y, gain: 0.75 }, GLOW, DARK],
    map(x, y, z) {
      begin();
      // Two teeth of the roof: the one above this point, and the tall back of the one before it.
      const u = cell(x / 0.62) * 0.62, roof = min((y - 0.01 - 0.548 * u) * 0.877, max((y - 0.35 - 0.548 * u) * 0.877, u + 0.31)), body = max(abs(x) - 1.24, abs(z) - 0.62, -0.95 - y);
      const pane = max(abs(cell(x / 0.207 + 0.5)) * 0.207 - 0.055, abs(y + 0.6) - 0.14, abs(z - 0.62) - 0.03);
      put(max(body, roof, -pane), 0, floor(x / 0.62 + 0.5) + 5);
      put(max(abs(x - 0.72) - 0.055, abs(y + 0.6) - 0.14, abs(z - 0.6) - 0.012), 2, 12);
      [[-0.95, 1.05, 0.15], [-0.45, 0.78, 0.13]].forEach(([cx, top, R], i) => put(max(hypot(x - cx!, z + 0.35) - (R! + 0.05 * ease(1, -0.4, y) + 0.022 * ease(top! - 0.09, top! - 0.07, y)), y - top!, -0.6 - y) * 0.9, 0, 20 + i));
      for (const i of smoke(x, y, z)) put(puff(i, x, y, z), 1, 30 + (i % 7));
      return nearest();
    },
  });
};

/* ── Philosophy and history ─────────────────────────────────────────── */

function colonnade(broken: boolean, r: Rand): Subject {
  const xs = [-1.25, 0.02, 1.29], snapped = broken ? 2 : -1, stump = r.range(0.0, 0.6), half = broken ? 1.22 : 1.95, off = broken ? -0.62 : 0;
  return solid({
    bound: 3.05, unit: 2.15, yaw: -0.22, pitch: 0.1, floor: [0, 1, 0, -2.02], reach: 3, light: [-0.62, 0.5, 0.75], stride: 0.75, gamma: 1.55,
    materials: [{ v: upright }, { v: upright }, { v: upright, gain: 0.8 }],
    map(x, y, z) {
      begin();
      for (let i = 0; i < 3; i++) put(box(x, y + 1.55 + i * 0.155, z, 1.9 + i * 0.12, 0.07, 0.62 + i * 0.12), 1, i);
      for (let i = 0; i < 3; i++) {
        const X = x - xs[i]!, l = hypot(X, z), cut = i === snapped, top = cut ? stump + 0.14 * sin(X * 7 + 1) + 0.1 * sin(z * 9) : 1.28;
        if (l > 0.75) { put(l - 0.6, 0, 10 + i); continue; }
        const h = (y + 1.47) / 2.75, R = 0.37 - 0.085 * h + 0.018 * sin(clamp(h) * PI), flute = 0.042 * abs(cos(atan2(z, X) * 10));
        put(max(l - R + flute - 0.02, y - top, -1.48 - y) * 0.8, 0, 10 + i);
        if (cut) continue;
        put(max(l - mix(0.31, 0.47, clamp((y - 1.28) / 0.17)), y - 1.45, 1.26 - y) * 0.8, 1, 20 + i);
        put(box(X, y - 1.52, z, 0.5, 0.075, 0.5), 1, 26 + i);
      }
      put(box(x - off, y - 1.72, z, half, 0.12, 0.42), 1, 40); put(box(x - off, y - 1.95, z, half, 0.105, 0.38), 0, 41);
      if (y > 1.75) for (let i = 0; i < (broken ? 6 : 10); i++) put(box(x + 1.68 - i * 0.36, y - 1.95, z - 0.39, 0.09, 0.085, 0.02), 1, 50 + i);
      if (broken) { // the fallen drum
        const X = x - 1.36, Z = z - 1.5, Y = y + 1.68, u = X * 0.5 + Z * 0.87, w = Z * 0.5 - X * 0.87;
        put(max(hypot(Y, w) - 0.36 + 0.035 * abs(cos(atan2(w, Y) * 9)), abs(u) - 0.42) * 0.8, 2, 60);
      }
      return nearest();
    },
  });
}
/** Three columns that still hold something up. */
export const columns: Make = (r) => colonnade(false, r);
/** The same, a few centuries on. */
export const ruin: Make = (r) => colonnade(true, r);

/** Arches above arches, with a ball left in front of one. */
export const arcade: Make = (r) => {
  const at = (r.int(0, 3) - 1.5) * 1.12;
  return solid({
    bound: 4.4, unit: 2.7, yaw: 0.62, pitch: 0.26, stride: 0.8, gamma: 1.5, floor: [0, 1, 0, -1.7], reach: 4.6, light: [-0.5, 0.62, 0.75],
    materials: [{ v: upright }, { v: (x, y, _z, _nx, _ny, nz) => (abs(nz) > 0.6 ? x + y : y), gain: 0.95 }, { v: (_x, y) => y }],
    map(x, y, z) {
      begin();
      for (let f = 0; f < 2; f++) {
        const P = 1.12, reach = f ? 1.5 : 2.5, long = (reach + 0.5) * P + 0.11, X = x + (f ? 1.12 : 0), c = clamp(round(X / P - 0.5) + 0.5, -reach, reach), u = X - c * P, Y = y + 1.7 - f * 1.72;
        const arch = max(min(hypot(u, Y - 0.86) - 0.38, max(abs(u) - 0.38, Y - 0.86)), -Y - 1);
        put(max(box(X, Y - 0.8, z, long, 0.8, 0.42), -max(arch, abs(z) - 1)) * 0.95, 0, f);
        put(max(abs(hypot(u, Y - 0.86) - 0.425) - 0.035, 0.86 - Y, abs(z) - 0.46, abs(X) - long), 1, 2);
        put(box(X, Y - 1.64, z, long + 0.06, 0.05, 0.5), 1, 4 + f);
        put(max(abs(abs(u) - 0.56) - 0.05, abs(z) - 0.47, Y - 1.6, -Y, abs(X) - long), 1, 8 + f);
      }
      put(hypot(x - at, y + 1.38, z - 1.35) - 0.32, 2, 12);
      return nearest();
    },
  });
};

/** Walls in rings, and one way through. */
export const labyrinth: Make = (r) => {
  const rings = 6, step = 0.235, gaps = Array.from({ length: rings + 1 }, (_, k) => (k === rings ? -PI / 2 : r.range(0, TAU))), bars = Array.from({ length: rings }, (_, k) => gaps[k]! + r.pick([-1, 1]) * r.range(0.35, 0.7));
  const wrap = (a: number) => a - TAU * round(a / TAU);
  return solid({
    bound: 1.95, unit: 1.6, pitch: 0.92, yaw: r.range(-0.3, 0.3), light: [-0.75, 0.62, 0.35], stride: 0.8, floor: [0, 1, 0, -0.13], reach: 1.95,
    materials: [{ v: (x, y, z, _nx, ny) => (ny > 0.7 ? hypot(x, z) : y * 0.6 + atan2(z, x) * 0.5), gain: 0.95 }, {}, { v: (_x, y) => y }],
    map(x, y, z) {
      begin();
      const l = hypot(x, z), t = atan2(z, x);
      let d = 1e9;
      for (let k = max(0, floor(l / step) - 2); k <= min(rings, floor(l / step) + 1); k++) {
        const R = (k + 1) * step, open = k === rings ? 0.2 : 0.115;
        d = min(d, max(abs(l - R) - 0.032, open - abs(wrap(t - gaps[k]!)) * l));
        if (k < rings) { const a = bars[k]!, u = x * cos(a) + z * sin(a), w = z * cos(a) - x * sin(a); d = min(d, max(abs(w) - 0.03, abs(u - R - step / 2) - step / 2)); }
      }
      put(max(d, abs(y) - 0.13), 0, 0);
      put(hypot(x, y + 0.02, z) - 0.1, 2, 1);
      return nearest();
    },
  });
};

/** Sand running out of one half and into the other. */
export const hourglass: Make = (r) => {
  const left = r.range(0.2, 0.5), glass = (y: number) => { const a = abs(y); return 0.06 + 0.53 * ease(0.0, 0.62, a) - 0.13 * max(0, (a - 0.62) / 0.36) ** 2; };
  return solid({
    bound: 1.7, unit: 1.3, yaw: 0.4, pitch: 0.14, floor: [0, 1, 0, -1.18], light: [-0.65, 0.65, 0.6], stride: 0.72,
    materials: [{ v: upright }, { v: (_x, y) => y * 1.3, dark: -0.12, gain: 0.75 }, { v: (_x, y) => y * 1.3, gain: 0.9 }],
    map(x, y, z) {
      begin();
      const l = hypot(x, z), Y = abs(y);
      put(drum(x, Y - 1.09, z, 0.76, 0.05) - 0.02, 0, 0); put(drum(x, Y - 0.99, z, 0.6, 0.03) - 0.01, 0, 1);
      for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + 0.55, X = x - 0.66 * cos(a), Z = z - 0.66 * sin(a); put(max(hypot(X, Z) - (0.045 + 0.028 * cos(y * 9) ** 2 * ease(0.95, 0.5, Y)), Y - 1.05) * 0.85, 0, 2 + i); }
      const heaped = y < 0 ? y < -0.96 + (1 - left) * 0.72 - l * 0.45 : y < left * 0.86 + l * 0.22 - 0.03;
      put(max(l - glass(y), Y - 0.97) * 0.72, heaped ? 2 : 1, heaped ? 11 : 10);
      return nearest();
    },
  });
};

/** One king stands, the other has been laid down. */
export const endgame: Make = (r) => {
  const profile = turned([[0, 0.5], [0.13, 0.5], [0.17, 0.42], [0.25, 0.43], [0.42, 0.27], [1.3, 0.155], [1.34, 0.3], [1.42, 0.3], [1.46, 0.19], [1.52, 0.19], [1.93, 0.33], [1.97, 0.3], [2.1, 0.1]]), side = r.range(0.1, 0.35);
  const king = (x: number, y: number, z: number, m: number, part: number) => {
    const l = hypot(x, z);
    if (l > 0.9 || y < -0.5 || y > 3) { put(max(l - 0.5, -y, y - 2.45), m, part); return; }
    put(max(l - profile(clamp(y, 0, 2.1)), y - 2.1, -y) * 0.62, m, part);
    put(box(x, y - 2.27, z, 0.042, 0.19, 0.035) - 0.01, m, part + 1); put(box(x, y - 2.3, z, 0.13, 0.042, 0.035) - 0.01, m, part + 2);
  };
  const lie = 0.075, cl = cos(lie), sl = sin(lie), ct = cos(side), st = sin(side);
  return solid({
    bound: 2.25, unit: 1.6, yaw: 0.25, pitch: 0.24, floor: [0, 1, 0, -1.25], reach: 2.3, centre: [0.1, -0.2, 0], light: [-0.65, 0.68, 0.55], stride: 0.9,
    materials: [{ v: round3 }, {}, { v: (x, y) => x * 0.9 + y * 0.35 }],
    map(x, y, z) {
      begin();
      king(x + 0.62, y + 1.25, z + 0.35, 0, 0);
      const X = (x + 0.62) * ct + (z - 0.72) * st, Z = (z - 0.72) * ct - (x + 0.62) * st, Y = y + 0.82;
      king(Y * cl + X * sl, X * cl - Y * sl, Z, 2, 10);
      return nearest();
    },
  });
};

/** A lit candle in its dish. */
export const candle: Make = (r) => {
  const salt = r.range(0, 9), drips = Array.from({ length: 7 }, (_, i) => [(i / 7) * TAU + r.range(0, 0.5), r.range(0.15, 0.75)] as const).map(([a, long]) => [cos(a), sin(a), long] as const);
  const drip = (i: number, x: number, y: number, z: number) => { const [a, b, long] = drips[i]!; return rod(x, y, z, 0.27 * a, 0.36, 0.27 * b, 0.285 * a, 0.36 - long, 0.285 * b, 0.035, 0.05); }, around = candidates(7, drip, 2);
  return solid({
    bound: 1.9, unit: 1.4, centre: [0, -0.05, 0], yaw: 0.3, pitch: 0.24, floor: [0, 1, 0, -1.22], reach: 1.9, light: [-0.6, 0.6, 0.65], stride: 0.8,
    materials: [{ v: round3 }, { v: round3, dark: 0.05 }, { v: (_x, y) => y, gain: 0.35 }, DARK],
    map(x, y, z) {
      begin();
      const l = hypot(x, z), t = atan2(z, x);
      put(max(l - 0.27 - (l < 0.4 ? 0.012 * noise(y * 4 + salt, t * 2) : 0.012), y - 0.42 - 0.07 * sin(t + salt) - 0.05 * l, -1.1 - y) * 0.85, 0, 0);
      for (const i of around(x, y, z)) put(drip(i, x, y, z), 0, 1);
      put(rod(x, y, z, 0, 0.36, 0, 0.02, 0.62, 0, 0.016), 3, 2);
      const Y = y - 0.92, R = 0.165 * sqrt(max(0, 1 - ((Y + 0.08) / 0.4) ** 2)) * (1 - 0.55 * ease(-0.05, 0.42, Y));
      put(max(hypot(x - 0.03 * sin(Y * 4), z) - R, abs(Y + 0.02) - 0.38) * 0.6, 2, 3);
      put(max(abs(y + 1.1 - 0.16 * ease(0.55, 0.92, l)) - 0.03, l - 0.92) * 0.8, 1, 4);
      put(max(l - 0.36, abs(y + 1.0) - 0.09) - 0.01, 1, 5);
      put(hypot(hypot(x - 1.12, y + 0.98) - 0.19, z) - 0.036, 1, 6);
      return nearest();
    },
  });
};

/** A two-handled jar with one piece found and put back. */
export const amphora: Make = (r) => {
  const shape = turned([[-1.42, 0.3], [-1.34, 0.28], [-1.24, 0.12], [-0.15, 0.66], [0.2, 0.66], [0.62, 0.2], [1.08, 0.19], [1.16, 0.3], [1.28, 0.3]]), turn = r.range(0.6, 1.1);
  const shardEdges = Array.from({ length: 6 }, (_, i) => [(i / 6) * TAU + r.range(-0.3, 0.3), r.range(0.17, 0.33)] as const);
  return solid({
    bound: 1.75, unit: 1.4, centre: [0, -0.07, 0], pitch: 0.14, floor: [0, 1, 0, -1.42], reach: 1.75, light: [-0.65, 0.6, 0.62], stride: 0.6,
    materials: [{ v: round3 }, { v: round3, dark: 0.12 }, { v: round3 }],
    map(x, y, z) {
      begin();
      const l = hypot(x, z), t = atan2(x, z), d = max(l - shape(y), y - 1.28, -1.42 - y);
      const u = (t - turn * 0.4) * 0.62, w = y + 0.16, shard = shardEdges.every(([a, d]) => u * cos(a) + w * sin(a) < d);
      const band = (y > 0.27 && y < 0.33) || (y > 0.05 && y < 0.21 && abs(cell(t * 3.2)) * 0.32 < y - 0.05) || (y > -0.02 && y < 0.015) || (y > -0.86 && y < -0.58 && abs(cell(t * 2.6)) < 0.3 - (y + 0.86));
      put(max(d, y > 1.2 ? 0.22 - l : -9), shard ? 2 : band ? 1 : 0, shard ? 1 : 0);
      const X = abs(x);
      put(rod(X, y, z, 0.17, 1.0, 0, 0.42, 0.98, 0, 0.05), 0, 3); put(rod(X, y, z, 0.42, 0.98, 0, 0.55, 0.78, 0, 0.05), 0, 3); put(rod(X, y, z, 0.55, 0.78, 0, 0.5, 0.3, 0, 0.05, 0.06), 0, 3);
      return nearest();
    },
  });
};

/** A bowl that broke and was mended along the break. */
export const bowl: Make = (r) => {
  const R = 1.0, on = (a: number, h: number) => { const q = sqrt(max(0, R * R - h * h)); return [q * cos(a), h, q * sin(a)] as const; };
  const start = r.range(1.1, 1.5), seams: (readonly [number, number, number])[][] = [];
  for (let k = 0; k < 5; k++) {
    const line = [on(start, -0.42)];
    let a = start, h = -0.42;
    for (let i = 0; i < 5; i++) { a += (k - 2) * 0.17 + r.bell() * 0.26; h += (k % 2 ? 0.15 : i < 2 ? 0.1 : 0.17) + r.bell() * 0.07; line.push(on(a, min(0.3, h))); }
    seams.push(line);
  }
  return solid({
    bound: 1.35, unit: 1.15, centre: [0, -0.3, 0], pitch: 0.42, floor: [0, 1, 0, -1.0], reach: 1.5, light: [-0.6, 0.72, 0.5], stride: 0.8,
    materials: [{ v: (x, y, z, _nx, ny) => (abs(ny) > 0.95 ? x + z * 0.2 : y) }, { v: (_x, y) => y, dark: 0.1 }, GLOW],
    map(x, y, z) {
      begin();
      const l = hypot(x, y, z), shell = max(abs(l - R + 0.045) - 0.045, y - 0.26 - 0.012 * sin(atan2(z, x) * 5));
      let seam = 9;
      if (shell < 0.06) for (const line of seams) for (let i = 1; i < line.length; i++) { const a = line[i - 1]!, b = line[i]!; seam = min(seam, rod(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], 0.019)); }
      put(shell, seam < 0 ? 2 : 0, seam < 0 ? 1 : 0);
      put(max(abs(hypot(x, z) - 0.38) - 0.035, abs(y + 0.96) - 0.06), 1, 2);
      return nearest();
    },
  });
};

/* ── Society and people ─────────────────────────────────────────────── */

/** Many figures and one that is not like them. */
export const crowd: Make = (r) => {
  const gap = 0.78, seat = [r.int(4, 6), r.int(6, 8)] as const, people: (readonly [x: number, z: number, height: number, material: number, part: number])[] = [];
  for (let i = 0; i < 11; i++) for (let j = 0; j < 13; j++) { const one = i === seat[0] && j === seat[1]; if (one || !r.chance(0.14)) people.push([(i - 5) * gap + r.range(-0.17, 0.17), (j - 6) * gap + r.range(-0.17, 0.17), r.range(0.84, 1.16), one ? 2 : 0, (i * 7 + j) % 60]); }
  const around = candidates(people.length, (i, x, y, z) => { const [a, b, tall] = people[i]!; return rod(x, y, z, a, -0.6, b, a, -0.6 + tall, b, 0.19); }, 6.4, { loose: 0.1, cells: 48 });
  return solid({
    bound: 6.3, unit: 4.2, yaw: 0.42, pitch: 0.62, stride: 0.62, floor: [0, 1, 0, -0.6], reach: 6, light: [-0.85, 0.62, 0.5], gamma: 1.6,
    materials: [{ v: (_x, y) => y }, {}, { v: (_x, y) => y }],
    map(x, y, z) {
      begin();
      if (y > 0.95) return y - 0.7;
      for (const i of around(x, y, z)) {
        const [a, b, tall, m, part] = people[i]!, X = x - a, Z = z - b, Y = (y + 0.6) / tall, l = hypot(X, Z);
        put(max(l - (Y < 0.14 ? 0.225 : mix(0.2, 0.075, ease(0.1, 0.85, Y))), -Y, Y - 0.92) * 0.75, m, part);
        put(hypot(X, (Y - 0.8) * 1.5, Z) - 0.12, m, part); put(hypot(X, (Y - 1.03) * tall, Z) - 0.155, m, part);
      }
      return nearest();
    },
  });
};

/** Roofs up a hill. Someone is home in one of them. */
export const houses: Make = (r) => {
  const all: [number, number, number, number, number, number, number, number][] = [];
  for (let row = 0; row < 5; row++) { let x = -2.05 + r.range(0, 0.25); while (x < 1.8) { const w = r.range(0.3, 0.46); all.push([x + w, -1.75 + row * 0.5, 1.4 - row * 0.68, w - 0.01, r.range(0.55, 1.05), 0.34, r.range(0.2, 0.38), r.chance(0.35) ? 1 : 0]); x += 2 * w; } }
  const home = r.int(8, all.length - 5), around = candidates(all.length, (i, x, y, z) => { const h = all[i]!; return max(abs(x - h[0]) - h[3], abs(z - h[2]) - h[5], y - h[1] - h[4] - h[6]); }, 4.1, { loose: 0.42 });
  return solid({
    bound: 3.7, unit: 2.35, centre: [0, -0.3, 0], yaw: 0.42, pitch: 0.3, crease: true, stride: 0.7, light: [-0.5, 0.62, 0.75], gamma: 1.4,
    materials: [{ v: upright }, { v: (x, _y, z) => x + z, dark: 0.08 }, { v: (x, _y, z) => x + z }, DARK],
    map(x, y, z) {
      begin();
      for (const k of around(x, y, z)) {
        const h = all[k]!, X = x - h[0], Y = y - h[1], Z = z - h[2], far = max(abs(X) - h[3], abs(Z) - h[5], Y - h[4] - h[6]);
        if (far > 0.35) { put(far - 0.03, 0, k); continue; }
        const rise = h[7] ? h[6] / h[3] : h[6] / h[5], roof = (Y - h[4] - h[6] * (1 - (h[7] ? abs(X) / h[3] : abs(Z) / h[5]))) / hypot(1, rise);
        let d = max(abs(X) - h[3], abs(Z) - h[5], -Y - 0.8, roof);
        const sill = round(Y / 0.27) * 0.27;
        if (sill < h[4] - 0.17 && sill > -0.6 && abs(d) < 0.06) {
          const wx = abs(cell(X / 0.2)) * 0.2, wy = abs(cell(Y / 0.27)) * 0.27, wz = abs(cell(Z / 0.2)) * 0.2;
          d = max(d, -min(max(wx - 0.042, wy - 0.07, h[5] - 0.045 - abs(Z), abs(X) - h[3] + 0.06), max(wz - 0.042, wy - 0.07, h[3] - 0.045 - abs(X), abs(Z) - h[5] + 0.06)));
        }
        put(d * 0.9, k === home ? 2 : 0, k);
        put(max(roof - 0.035, -roof, abs(X) - h[3] - 0.03, abs(Z) - h[5] - 0.04) * 0.9, k === home ? 2 : 1, k);
        put(box(X - h[3] * 0.5, Y - h[4] - h[6] * 0.75, Z, 0.05, 0.24, 0.05), 0, k);
      }
      return nearest();
    },
  });
};

/** A sealed box, and a paper on its way in. */
export const ballot: Make = (r) => {
  const lean = r.range(0.14, 0.24), c = cos(lean), s = sin(lean);
  return solid({
    bound: 1.75, unit: 1.3, centre: [0, 0.05, 0], yaw: -0.5, pitch: 0.4, crease: true, floor: [0, 1, 0, -1.1], reach: 1.9, light: [-0.55, 0.72, 0.6], stride: 0.85,
    materials: [{ v: upright }, { v: upright, dark: 0.06 }, { v: (x, y) => x * 0.3 + y, gain: 0.8 }, DARK],
    map(x, y, z) {
      begin();
      put(max(box(x, y + 0.5, z, 0.9, 0.6, 0.62), -max(abs(x) - 0.52, abs(z) - 0.05, 0 - y)), 0, 0);
      put(max(box(x, y - 0.14, z, 0.98, 0.075, 0.7), -max(abs(x) - 0.52, abs(z) - 0.055)), 1, 1);
      for (const at of [-0.62, 0.62]) put(box(x - at, y + 0.02, z - 0.72, 0.07, 0.13, 0.025), 1, 2);
      const X = x * c + (y - 0.62) * s, Y = (y - 0.62) * c - x * s;
      put(box(X, Y, z, 0.4, 0.6, 0.012), 2, 3);
      return nearest();
    },
  });
};

/** A stone bridge. Take out the marked stone and there is no bridge. */
export const bridge: Make = () => {
  const spans = [[-1.28, 0.44], [0, 0.68], [1.28, 0.44]] as const;
  return solid({
    bound: 2.45, unit: 1.75, yaw: 0.36, pitch: 0.16, floor: [0, 1, 0, -0.82], reach: 2.45, light: [-0.55, 0.7, 0.62], stride: 0.85,
    materials: [{ v: upright }, { v: (x, y, _z, _nx, ny, nz) => (abs(nz) > 0.6 ? atan2(y + 0.55, x - spans[round(clamp(x / 1.28, -1, 1)) + 1]![0]) * 0.6 : ny > 0.6 ? x : y) }, { v: (x) => x }],
    map(x, y, z) {
      begin();
      const deck = 0.42 - 0.1 * x * x * 0.55, wall = max(y - deck, -0.82 - y, abs(z) - 0.42, abs(x) - 2.05);
      let hole = 9, ring = 9;
      for (const [cx, R] of spans) { const l = y > -0.55 ? hypot(x - cx, y + 0.55) : abs(x - cx); hole = min(hole, l - R); ring = min(ring, max(abs(l - R - 0.065) - 0.062, -0.82 - y)); }
      put(max(wall, -hole) * 0.95, 0, 0);
      const middle = abs(atan2(x, y + 0.55)) < 0.085;
      put(max(ring, abs(z) - 0.455), middle && y > 0 ? 2 : 1, middle && y > 0 ? 40 : floor(atan2(y + 0.55, x - (spans[round(clamp(x / 1.28, -1, 1)) + 1]![0])) * 6) + 20);
      put(max(abs(y - deck - 0.09) - 0.09, abs(abs(z) - 0.39) - 0.05, abs(x) - 2.08), 0, 2);
      put(max(abs(y - deck - 0.2) - 0.03, abs(abs(z) - 0.39) - 0.08, abs(x) - 2.12), 1, 3);
      return nearest();
    },
  });
};

/** Steps round a post, the same one again and again until you are somewhere else. */
export const stairs: Make = (r) => {
  const n = 21, turn = 0.4, rise = 0.135, base = -1.42, mark = r.int(12, 15), way = Array.from({ length: n }, (_, i) => [cos(i * turn), sin(i * turn)] as const);
  return solid({
    bound: 2.05, unit: 1.6, yaw: r.range(0.1, 0.5), pitch: 0.3, floor: [0, 1, 0, -1.48], reach: 2.05, light: [-0.6, 0.72, 0.52], stride: 0.8,
    materials: [{ v: upright }, { v: (_x, y) => y, dark: 0.05 }, { v: upright }, DARK],
    map(x, y, z) {
      begin();
      const l = hypot(x, z), t = atan2(z, x), near = clamp(round((y - base) / rise), -2, n + 1);
      put(max(l - 0.13, abs(y - 0.02) - 1.5), 1, 0);
      for (let i = max(0, near - 3); i <= min(n - 1, near + 5); i++) {
        const [c, s] = way[i]!, X = x * c + z * s, Z = z * c - x * s, h = base + i * rise;
        put(max(box(X - 0.56, y - h, Z, 0.5, 0.036, 0.24), abs(Z) - 0.06 - X * 0.19), i === mark ? 2 : 0, 1 + i);
        put(rod(X, y, Z, 1.0, h, 0, 1.0, h + 0.56, 0, 0.013), 3, 30 + i);
      }
      const k = round((((y - 0.56 - base) / rise) * turn - t) / TAU), along = clamp((t + k * TAU) / turn, 0, n - 1);
      put(hypot(x - cos(along * turn), z - sin(along * turn), y - base - along * rise - 0.56) * 0.9 - 0.03, 1, 60);
      return nearest();
    },
  });
};

/** A chair that somebody has left. */
export const chair: Make = (r) => solid({
  bound: 1.75, unit: 1.25, yaw: r.range(0.5, 0.7), pitch: 0.3, crease: true, floor: [0, 1, 0, -1.1], reach: 2.3, light: [-0.85, 0.52, -0.1],
  materials: [{ v: upright }, { v: upright }, { v: (x, _y, z) => x - z * 0.3 }],
  map(x, y, z) {
    begin();
    const X = abs(x), lean = z + 0.5 + max(0, y + 0.1) * 0.13;
    put(rod(X, y, z, 0.5, -1.1, 0.5, 0.47, -0.12, 0.46, 0.04, 0.052), 0, 0);
    put(max(abs(X - 0.48) - 0.05, abs(lean) - 0.045, abs(y) - 1.1), 0, 1);
    put(box(x, y + 0.08, z, 0.56, 0.055, 0.54) - 0.01, 2, 2);
    put(max(abs(y - 0.98) - 0.1 + 0.05 * (x / 0.5) ** 2, abs(lean) - 0.035, X - 0.52), 0, 3);
    for (let i = -1; i <= 1; i++) put(max(abs(x - i * 0.22) - 0.034, abs(lean) - 0.02, abs(y - 0.42) - 0.5), 0, 4);
    put(rod(X, y, z, 0.49, -0.72, 0.48, 0.49, -0.72, -0.48, 0.026), 0, 5); put(rod(x, y, z, -0.48, -0.6, 0.48, 0.48, -0.6, 0.48, 0.026), 0, 6);
    return nearest();
  },
});

/** A door standing open, and the light that comes with it. */
export const door: Make = (r) => {
  const open = r.range(0.85, 1.15), c = cos(open), s = sin(open);
  return solid({
    bound: 2.2, unit: 1.5, yaw: -0.38, pitch: 0.26, crease: true, light: [-0.5, 0.7, 0.65], floor: [0, 1, 0, -1.2], reach: 2.2,
    materials: [{ v: upright }, { v: (_x, y) => y, dark: 0.05 }, GLOW, DARK],
    map(x, y, z) {
      begin();
      put(max(box(x, y, z, 1.15, 1.2, 0.09), -max(abs(x) - 0.45, y - 0.72)), 0, 0);
      put(max(abs(max(abs(x) - 0.5, y - 0.77)) - 0.05, abs(z) - 0.13, -1.2 - y), 1, 1);
      put(box(x, y + 0.24, z + 0.12, 0.45, 0.96, 0.01), 2, 2);
      const X = (x + 0.45) * c + z * s, Z = z * c - (x + 0.45) * s, leaf = box(X - 0.44, y + 0.24, Z, 0.44, 0.94, 0.03);
      const panel = max(abs(X - 0.44) - 0.3, abs(abs(y + 0.24) - 0.42) - 0.32);
      put(max(leaf, min(0.018 - abs(panel), 0.03 - abs(Z)) * 0.8), 1, 3); put(hypot(X - 0.78, y + 0.26, abs(Z) - 0.07) - 0.045, 3, 4);
      put(max(abs(y + 1.19) - 0.008, abs(x - z * 0.32) - 0.44 - z * 0.16, 0.1 - z, z - 1.55), 2, 5);
      return nearest();
    },
  });
};

/** A folded paper boat. */
export const boat: Make = (r) => solid({
  bound: 1.7, unit: 1.35, centre: [0, 0.5, 0], yaw: r.range(0.45, 0.7), pitch: 0.3, crease: true, stride: 0.8, floor: [0, 1, 0, 0.0], reach: 2, light: [-0.55, 0.75, 0.5],
  materials: [{ v: (x, y, _z, _nx, _ny, nz) => y + x * 0.35 * Math.sign(nz || 1) }, { v: (x, y) => y - x * 0.5, dark: 0.05 }, { v: (x, y) => x + y }],
  map(x, y, z) {
    begin();
    const X = abs(x), Z = abs(z), outer = (1.333 * X + 3.33 * Z - 1 - y * 1.576) / 3.92, hull = max(outer, y - 0.55 - 0.13 * X, -y);
    put(max(hull, -max(outer + 0.04, 0.07 - y)), 0, 0);
    put(max((X / 0.64 + Z / 0.17 + (y - 0.12) / 1.22 - 1) / 6.2, 0.1 - y), 1, 1);
    put(max(abs(z) - 0.012, abs(y - 1.42 - (x - 0.16) * 0.1) - 0.1 * (1 - x / 0.36), -x, x - 0.36), 2, 2);
    put(rod(x, y, z, 0, 1.2, 0, 0, 1.56, 0, 0.012), 0, 3);
    return nearest();
  },
});

/** An open book with pages turning. The ribbon keeps the place. */
export const book: Make = (r) => {
  const leaf = (rise: number, bend: number) => { const pts: [number, number][] = [[0, 0.1]]; let a = rise; for (let i = 0; i < 8; i++) { const [x, y] = pts[i]!; pts.push([x + cos(a) * 0.15, y + sin(a) * 0.15]); a -= bend; } return pts; };
  const leaves = [leaf(r.range(1.95, 2.1), -0.12), leaf(r.range(1.45, 1.6), 0.13), leaf(r.range(1.0, 1.15), 0.16)];
  const page = (t: number) => 0.09 + 0.3 * t ** 0.4 * (1 - t) ** 0.7;
  return solid({
    bound: 1.75, unit: 1.4, yaw: 0.42, pitch: 0.52, crease: false, floor: [0, 1, 0, -0.08], reach: 1.9, light: [-0.55, 0.78, 0.45], stride: 0.6,
    materials: [{ v: (x, y, z, _nx, ny) => (ny > 0.5 ? z * 0.9 : y * 2.2 + x * 0.05) }, { v: upright, dark: 0.1 }, { v: (_x, _y, z) => z }],
    map(x, y, z) {
      begin();
      const X = abs(x), t = clamp(X / 1.22);
      put(max((y - page(t)) * 0.8, -y, X - 1.22 + 0.03 * sin(y * 40), abs(z) - 0.84), 0, x < 0 ? 0 : 1);
      put(box(x, y + 0.04, z, 1.3, 0.03, 0.91), 1, 2);
      leaves.forEach((pts, k) => {
        let d = 9;
        for (let i = 1; i < pts.length; i++) d = min(d, rod(x, y, 0, pts[i - 1]![0], pts[i - 1]![1], 0, pts[i]![0], pts[i]![1], 0, 0.007));
        put(max(d, abs(z) - 0.83), 0, 3 + k);
      });
      put(max(abs(x - 0.06 - (z - 0.84) * 0.12) - 0.045, abs(y - max(0.0, 0.1 - max(0, z - 0.8) * 0.9)) - 0.012, abs(z - 0.98) - 0.3), 2, 10);
      return nearest();
    },
  });
};

/** A lighthouse on its rocks. */
export const lighthouse: Make = (r) => {
  const window = (x: number, y: number, z: number) => z > 0 && abs(x - 0.02) < 0.042 && y < 0.45 && y > -1.0 && abs(cell((y + 0.36) / 0.58)) * 0.58 < 0.08;
  const facets = [[0, 0, 0.78, 0.5], [-0.62, 0.3, 0.45, 0.32], [0.66, 0.2, 0.5, 0.36]].map(([x, z, wide, high]) => ({ x: x!, z: z!, wide: wide!, high: high!, planes: Array.from({ length: 17 }, (_, i) => { const y = r.range(-0.1, 0.8), a = (i / 17) * TAU * 3 + r.range(0, 0.7), q = sqrt(1 - y * y); return [q * cos(a), y, q * sin(a), r.range(0.72, 1)] as const; }) }));
  return solid({
    bound: 1.95, unit: 1.6, yaw: 0.3, pitch: 0.14, crease: true, light: [-0.65, 0.6, 0.6], stride: 0.75,
    materials: [{ v: round3 }, { v: round3, dark: 0.1 }, GLOW, { v: (x, y, z) => y + x * 0.4 + z * 0.2, dark: 0.22 }],
    map(x, y, z) {
      begin();
      const l = hypot(x, z);
      put(max(l - mix(0.4, 0.235, clamp((y + 1.4) / 2.1) ** 0.8), y - 0.72, -1.5 - y) * 0.95, window(x, y, z) ? 3 : cell(y / 0.86 + 0.2) > 0 ? 1 : 0, window(x, y, z) ? 9 : cell(y / 0.86 + 0.2) > 0 ? 1 : 0);
      put(drum(x, y - 0.75, z, 0.38, 0.035), 0, 2);
      if (l > 0.2) { const a = (cell((atan2(z, x) * 12) / TAU) * TAU) / 12; put(max(hypot(l * cos(a) - 0.35, l * sin(a)) - 0.012, abs(y - 0.86) - 0.1), 3, 3); put(hoop(x, y - 0.96, z, 0.35, 0.014), 3, 3); }
      put(drum(x, y - 0.99, z, 0.19, 0.19), 2, 4);
      put(max(l - 0.25 * sqrt(max(0.0001, 1 - clamp((y - 1.18) / 0.27) ** 2)), 1.18 - y) * 0.8, 0, 5); put(hypot(x, y - 1.5, z) - 0.045, 0, 6);
      facets.forEach((k, i) => { let d = -9; for (const q of k.planes) d = max(d, ((x - k.x) / k.wide) * q[0] + ((y + 1.62) / k.high) * q[1] + ((z - k.z) / k.wide) * q[2] - q[3]); put(max(d * k.high * 0.8, -1.66 - y), 3, 10 + i); });
      return nearest();
    },
  });
};

/** A gramophone horn: a small sound made large. */
export const horn: Make = (r) => {
  const a = r.range(0.42, 0.6), axis = [sin(a) * 0.86, 0.36, cos(a) * 0.86] as const, long = hypot(...axis), n = axis.map((v) => v / long) as [number, number, number], from = [-0.35, -0.02, -0.3] as const;
  const wide = (s: number) => 0.07 + 0.24 * s + 0.62 * s ** 3.4;
  return solid({
    bound: 1.95, unit: 1.45, centre: [0.1, -0.05, 0.1], yaw: 0.0, pitch: 0.16, floor: [0, 1, 0, -1.18], reach: 2, light: [-0.62, 0.7, 0.55], stride: 0.62,
    materials: [{ v: (x, y, z) => (x - from[0]) * n[0] + (y - from[1]) * n[1] + (z - from[2]) * n[2] }, { v: upright }, { v: (x, y) => atan2(y - 0.4, x - 0.35) * 0.55, dark: -0.05, gain: 0.95 }, DARK],
    map(x, y, z) {
      begin();
      const X = x - from[0], Y = y - from[1], Z = z - from[2], s = X * n[0] + Y * n[1] + Z * n[2], q = clamp(s / 1.25), rad = sqrt(max(0, X * X + Y * Y + Z * Z - s * s));
      const side = atan2(Y - s * n[1], X * n[2] - Z * n[0]), R = wide(q) * (1 + 0.035 * q * q * cos(side * 10));
      const shell = max(abs(rad - R) * 0.6 - 0.013, -s, s - 1.25);
      put(shell, rad < R ? 2 : 0, rad < R ? 1 : 0);
      put(rod(x, y, z, from[0], from[1], from[2], -0.62, -0.18, -0.36, 0.07, 0.06), 0, 2); put(rod(x, y, z, -0.62, -0.18, -0.36, -0.72, -0.5, -0.2, 0.06, 0.05), 0, 2); put(rod(x, y, z, -0.72, -0.5, -0.2, -0.3, -0.68, 0.15, 0.045, 0.035), 0, 2);
      put(box(x + 0.3, y + 1.0, z - 0.05, 0.62, 0.17, 0.56) - 0.015, 1, 3); put(drum(x + 0.25, y + 0.78, z - 0.1, 0.5, 0.025), 3, 4); put(disc(x + 0.3, y + 0.67, z - 0.15, 0.09, 0.05), 0, 5);
      return nearest();
    },
  });
};

/** Two dice. The marked one could still have been anything. */
export const dice: Make = (r) => {
  const pips: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
  const turns = [r.range(0.2, 0.6), r.range(-0.75, -0.35)], tops = r.pick([[6, 1], [5, 2], [3, 4], [2, 5]] as const);
  const die = (x: number, y: number, z: number, top: number, m: number, part: number) => {
    const d = box(x, y, z, 0.47, 0.47, 0.47) - 0.09;
    let pip = false;
    if (d < 0.02) {
      const ax = abs(x), ay = abs(y), az = abs(z), face = ay > ax && ay > az ? (y > 0 ? top : 7 - top) : ax > az ? (x > 0 ? (top % 3) + 1 : 6 - (top % 3)) : ((top + 1) % 3) + 1;
      const [u, w] = ay > ax && ay > az ? [x, z] : ax > az ? [z, y] : [x, y];
      pip = pips[face]!.some(([i, j]) => hypot(u - i * 0.27, w - j * 0.27) < 0.088);
    }
    put(d, pip ? 3 : m, part + (pip ? 1 : 0));
  };
  return solid({
    bound: 1.85, unit: 1.35, yaw: 0.35, pitch: 0.52, floor: [0, 1, 0, -0.56], reach: 1.95, light: [-0.6, 0.74, 0.5],
    materials: [{ v: upright }, {}, { v: upright }, { dark: 0.9 }],
    map(x, y, z) {
      begin();
      const [a, b] = turns as [number, number], x1 = x + 0.72, z1 = z + 0.1, x2 = x - 0.68, z2 = z - 0.35;
      die(x1 * cos(a) + z1 * sin(a), y, z1 * cos(a) - x1 * sin(a), tops[0], 0, 0);
      die(x2 * cos(b) + z2 * sin(b), y, z2 * cos(b) - x2 * sin(b), tops[1], 2, 10);
      return nearest();
    },
  });
};

/** A ladder with the middle rungs gone. */
export const ladder: Make = (r) => {
  const n = 12, gone = r.pick([4, 5]), rungs = Array.from({ length: n }, (_, i) => i).filter((i) => i < gone || i > gone + 2);
  return solid({
    bound: 1.95, unit: 1.6, yaw: 0.4, pitch: 0.05, roll: -0.1, floor: [0, 0, 1, -0.32], reach: 1.95, light: [-0.7, 0.45, 0.62],
    materials: [{ v: (_x, y) => y }, { v: (x) => x }, { v: (x) => x }],
    map(x, y, z) {
      begin();
      put(box(abs(x) - 0.38, y, z, 0.05, 1.72, 0.075) - 0.008, 0, x > 0 ? 1 : 0);
      for (const i of rungs) put(rod(x, y, z, -0.38, -1.52 + i * 0.276, 0, 0.38, -1.52 + i * 0.276, 0, 0.042), i === n - 1 ? 2 : 1, 2 + i);
      return nearest();
    },
  });
};

/** Leaves being ground in a mortar. */
export const mortar: Make = (r) => {
  const cup = turned([[-1.0, 0.56], [-0.88, 0.56], [-0.78, 0.32], [-0.62, 0.34], [0.1, 0.74], [0.18, 0.8], [0.3, 0.8]]), leaves = Array.from({ length: 5 }, (_, i) => { const a = i * 0.9 + 2.5 + r.range(0, 0.5); return [0.5 * cos(a), 0.36 + r.range(0, 0.1), 0.5 * sin(a), a, r.range(0.3, 0.8)] as const; });
  return solid({
    bound: 1.95, unit: 1.4, centre: [0.1, 0.15, 0], yaw: 0.2, pitch: 0.36, floor: [0, 1, 0, -1.0], reach: 1.95, light: [-0.6, 0.72, 0.52], stride: 0.65,
    materials: [{ v: round3 }, { v: (x, y) => y - x * 0.4 }, { v: (x, y, z) => x + z - y, gain: 0.85 }],
    map(x, y, z) {
      begin();
      const l = hypot(x, z);
      put(max(l - cup(y), y - 0.3, -1.0 - y, -max(l - 0.66 - 0.12 * clamp((y + 0.2) / 0.5), -0.25 - y)), 0, 0);
      put(rod(x, y, z, -0.12, -0.02, 0.05, 0.78, 1.36, -0.1, 0.2, 0.085), 1, 1); put(hypot(x - 0.82, y - 1.42, z + 0.1) - 0.13, 1, 2);
      leaves.forEach((k, i) => { const X = x - k[0], Y = y - k[1], Z = z - k[2], u = X * cos(k[3]) + Z * sin(k[3]), w = Z * cos(k[3]) - X * sin(k[3]), v = Y - u * k[4], long = clamp(1 - (u / 0.3) ** 2); put(max(abs(v) - 0.014, abs(w) - 0.13 * long, abs(u) - 0.3) * 0.7, 2, 3 + i); });
      return nearest();
    },
  });
};

/** The world on its stand, with one place marked. */
export const globe: Make = (r) => {
  const salt = r.range(0, 40), tilt = 0.41, c = cos(tilt), s = sin(tilt), pin = [r.range(-0.35, 0.1), r.range(0.1, 0.5)] as const, pz = sqrt(1 - pin[0] ** 2 - pin[1] ** 2);
  const land = (x: number, y: number, z: number) => fbm(x * 1.7 + salt, y * 1.7 + z * 1.3) + 0.12 * fbm(z * 5 + salt, x * 5) > 0.585;
  return solid({
    bound: 1.95, unit: 1.6, centre: [0, -0.28, 0], yaw: 0.0, pitch: 0.12, floor: [0, 1, 0, -1.95], reach: 2, light: [-0.62, 0.62, 0.6], stride: 0.85,
    materials: [{ v: (x, y) => y * c - x * s, dark: -0.04 }, { v: (x, y) => y * c + x * s, dark: 0.1 }, GLOW, { v: (x, y) => x + y, dark: 0.12 }],
    map(x, y, z) {
      begin();
      const l = hypot(x, y, z), X = x * c + y * s, Y = y * c - x * s, ground = l - 1.0;
      let m = 0;
      if (ground < 0.03) { if (land(X, Y, z)) m = 1; if (hypot(x - pin[0], y - pin[1], z - pz) < 0.085) m = 2; }
      put(ground, m, m);
      put(max(abs(hypot(x, y) - 1.13) - 0.03, abs(z) - 0.045, x * 0.9 - y * 0.35 - 0.98) - 0.006, 3, 4);
      put(rod(x, y, z, s * 1.16, c * 1.16, 0, s * 1.02, c * 1.02, 0, 0.035), 3, 5); put(rod(x, y, z, -s * 1.16, -c * 1.16, 0, -s * 1.02, -c * 1.02, 0, 0.035), 3, 6);
      put(max(hypot(x, z) - (0.07 + 0.04 * cos(y * 17) ** 2), abs(y + 1.45) - 0.33), 3, 7); put(drum(x, y + 1.85, z, 0.62 - 0.25 * ease(-1.9, -1.74, y), 0.08) * 0.8, 3, 8);
      return nearest();
    },
  });
};

/** Akashic's own figure: open rings about a point, and something passing. */
export const orbit: Make = (r) => {
  const rings = [0, 1, 2].map((i) => { const tilt = 1.12 + r.range(-0.1, 0.1), turn = (i * PI) / 3 + 0.35; return { n: [sin(tilt) * cos(turn), sin(tilt) * sin(turn), cos(tilt)] as const, R: 1.35 }; });
  const [a] = [r.range(-0.6, 0.3)], n = rings[0]!.n, u0 = [-n[1], n[0], 0] as const, ul = hypot(...u0), u = [u0[0] / ul, u0[1] / ul, 0] as const, w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]] as const;
  const body = [0, 1, 2].map((k) => 1.35 * (cos(a) * u[k]! + sin(a) * w[k]!)) as [number, number, number];
  return solid({
    bound: 1.7, unit: 1.35, light: [-0.6, 0.7, 0.6], stride: 0.85,
    materials: [{ v: (x, y) => y + x * 0.3 }, { v: (x, y) => y + x * 0.3 }, { v: (_x, y) => y }],
    map(x, y, z) {
      begin();
      rings.forEach(({ n: q, R }, i) => { const h = x * q[0] + y * q[1] + z * q[2], l = sqrt(max(0, x * x + y * y + z * z - h * h)); put(max(abs(l - R) - 0.05, abs(h) - 0.018) - 0.006, i === 1 ? 1 : 0, i); });
      const X = abs(x), Y = abs(y); // a four-point star, faceted like a cut stone
      put((sqrt(X) + sqrt(Y) + abs(z) * 2.6 - 0.66) * 0.16, 0, 8);
      put(hypot(x - body[0], y - body[1], z - body[2]) - 0.15, 2, 9);
      return nearest();
    },
  });
};
