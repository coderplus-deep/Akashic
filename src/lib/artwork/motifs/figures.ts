import { type Subject, cameo, formula, hypot, medal } from '../relief.ts';
import { type Rand, fbm, lattice, noise } from '../seed.ts';
import { clipped, discPath, fill, path, rectPath, smooth as smoothPath, stroke } from '../svg.ts';
import type { Pt } from '../types.ts';

/** The library of subjects. Every one is original and drawn from formulas; none is traced or downloaded. */

const { abs, cos, sin, max, min, sqrt, atan2, floor, exp, PI } = Math;
const TAU = PI * 2;
const smooth = (a: number, b: number, x: number) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A bump of height 1 at the centre of an ellipse. */
const bump = (x: number, y: number, a: number, b: number) => { const q = 1 - (x * x) / (a * a) - (y * y) / (b * b); return q > 0 ? sqrt(q) : 0; };

/** A coin struck with an ear of wheat. `left` is the share of the harvest still on it, `worn` how rubbed it is. */
export function wheatCoin(left = 1, worn = 0, seed = 1): Subject {
  const grains: { x: number; y: number; a: number }[] = [];
  for (let row = 0; row < 8; row++) for (const side of [-1, 1]) grains.push({ x: side * (0.115 - row * 0.006), y: -0.3 + row * 0.115 + (side > 0 ? 0.055 : 0), a: side * (0.52 - row * 0.012) });
  grains.push({ x: 0, y: 0.68, a: 0 });
  const kept = grains.filter((_, i) => lattice(i * 7 + seed, 91) < left || i === 0);
  const deep = 1 - worn * 0.55;
  return medal({
    bend: 1.15, relief: 1.15, flat: 0.3,
    height(x, y) {
      const r = hypot(x, y);
      if (r > 1) return NaN;
      const t = atan2(y, x);
      let h = 0.05 * smooth(0.885, 0.915, r) * (1 - 0.6 * smooth(0.975, 1, r)); // raised rim
      if (r > 0.965) h += 0.018 * cos(t * 150); // reeded edge
      if (r > 0.8 && r < 0.88) h += 0.03 * bump((((t / TAU) * 84) % 1 + 1) % 1 - 0.5, (r - 0.84) / 0.07, 0.42, 0.42); // ring of beads
      if (abs(x) < 0.5 && y > -0.72 && y < 0.8) {
        h = max(h, 0.035 * bump(x - 0.02 * sin(y * 5), 0, 0.022, 1) * smooth(-0.72, -0.66, y)); // stalk
        for (const g of kept) {
          if (abs(x - g.x) > 0.27 || abs(y - g.y - 0.15) > 0.3) continue;
          const dx = x - g.x, dy = y - g.y, c = cos(g.a), s = sin(g.a), u = dx * c - dy * s, v = dx * s + dy * c;
          h = max(h, 0.1 * bump(u, v - 0.02, 0.066, 0.115) * (1 - 0.3 * exp(-((u / 0.012) ** 2)))); // grain with its crease
          if (v > 0.08 && v < 0.42) h = max(h, 0.02 * bump(u - 0.05 * (v - 0.08) * g.a, 0, 0.011, 1)); // awn
        }
        for (const side of [-1, 1]) { // two long leaves
          const q = (y + 0.7) / 0.52, bow = side * (0.05 + 0.36 * sin(min(1, max(0, q)) * 1.35) ** 1.4);
          if (q > 0 && q < 1) h = max(h, 0.05 * bump(x - bow, 0, 0.05 * sin(q * PI) ** 0.7 + 0.002, 1) * (1 - 0.4 * exp(-(((x - bow) / 0.008) ** 2))));
        }
      }
      return h * deep + 0.006 * noise(x * 9 + seed, y * 9);
    },
  });
}
/** How rubbed a surface is at a point, 0..1. Turned off the axes so patches never look square. */
export function wear(x: number, y: number, seed: number): number {
  const u = x * 0.8 - y * 0.6, v = x * 0.6 + y * 0.8;
  return 0.5 * noise(u * 3.3 + seed, v * 3.3) + 0.27 * noise(x * 7.1 + seed, y * 7.1) + 0.23 * noise(u * 17, v * 17 + seed);
}

const upperLid = (x: number) => -(0.5 * max(0, 1 - x * x) ** 0.72) * (1 + 0.12 * x) - 0.02 * x;
const lowerLid = (x: number) => 0.39 * max(0, 1 - x * x) ** 0.86 * (1 - 0.14 * x);
/** The opening between the lids, as path data in the same units. */
export const EYE_OPENING = (() => {
  const step = Array.from({ length: 41 }, (_, i) => -1 + i / 20);
  return `M${[...step.map((x) => `${x.toFixed(3)} ${upperLid(x).toFixed(3)}`), ...step.reverse().map((x) => `${x.toFixed(3)} ${lowerLid(x).toFixed(3)}`)].join('L')}Z`;
})();
/** A human eye as light and shade. Half its width is one unit, y down. 0 is bright. */
export function eyeTone(x: number, y: number): number {
  const up = upperLid(x), low = lowerLid(x);
  const inside = abs(x) < 1 && y > up && y < low;
  if (inside) {
    const u = x - 0.02, v = y + 0.02, d = hypot(u, v), a = atan2(v, u);
    let t = 0.05 + 0.3 * smooth(0.6, 1, abs(x)) + 0.5 * smooth(0.17, 0, y - up);
    if (d < 0.44) {
      const fibre = noise(a * 9 + 40, d * 5) * 0.6 + noise(a * 23 + 90, d * 9) * 0.4;
      t = 0.34 + 0.42 * fibre + 0.45 * smooth(0.35, 0.43, d) - 0.22 * smooth(0.4, 0.2, d) * smooth(-0.1, 0.4, v) + 0.5 * smooth(0.2, 0, y - up);
      if (d < 0.19) t = 1;
      if (hypot(u + 0.13, v + 0.15) < 0.075) t = 0;
    }
    return min(1, t);
  }
  // Lids, crease, lashes and brow.
  const above = up - y, below = y - low;
  let t = 0.1 + 0.16 * smooth(1.6, 0.4, hypot(x * 0.8, y));
  if (abs(x) < 1.12 && y < 0.1) {
    const thick = (0.075 + 0.02 * x) * smooth(1.12, 0.86, abs(x));
    t = max(t, 0.98 * smooth(thick, thick * 0.4, above) * (above > -0.02 ? 1 : 0) * smooth(1.12, 1.03, abs(x)));
    const crease = -(0.5 * max(0, 1.12 - x * x * 0.9) ** 0.72) - 0.16 - y;
    t = max(t, 0.62 * exp(-((crease / 0.03) ** 2)) + 0.24 * smooth(0.22, 0, abs(crease - 0.12)));
    if (above > 0 && above < 0.24) { const lash = abs(sin((x * 1.08 + above * x * 0.9) * 21)); t = max(t, 0.85 * smooth(0.45, 0.9, lash) * smooth(0.24, 0.1, above)); }
  }
  if (abs(x) < 1 && below > 0) t = max(t, 0.5 * smooth(0.05, 0, below) + 0.2 * smooth(0.2, 0.05, abs(below - 0.12)));
  const brow = y + 0.98 - 0.2 * x * x + 0.1 * x;
  if (x > -1.15 && x < 1.3) t = max(t, (0.72 + 0.28 * noise((x + brow) * 26, brow * 9)) * smooth(0.15 - 0.05 * x, 0.05 - 0.04 * x, abs(brow)) * smooth(1.3, 0.9, abs(x - 0.06)));
  return min(1, t);
}

/** A head in profile facing right, about one unit each way from the centre, y down. */
const PROFILE: Pt[] = [
  [-0.56, 1.3], [-0.5, 1.05], [-0.47, 0.82], [-0.49, 0.6], [-0.6, 0.38], [-0.72, 0.12], [-0.76, -0.16], [-0.7, -0.44], [-0.54, -0.7], [-0.3, -0.87], [0, -0.94], [0.28, -0.89], [0.48, -0.75], [0.58, -0.55], [0.615, -0.36], [0.61, -0.24],
  [0.585, -0.15], [0.6, -0.06], [0.665, 0.05], [0.735, 0.15], [0.755, 0.2], [0.725, 0.245], [0.655, 0.265], [0.632, 0.295], [0.655, 0.345], [0.685, 0.385], [0.68, 0.415], [0.635, 0.435], [0.66, 0.462], [0.665, 0.505], [0.625, 0.545], [0.598, 0.585], [0.617, 0.64], [0.61, 0.705], [0.555, 0.765], [0.46, 0.785], [0.33, 0.765], [0.215, 0.765], [0.14, 0.835], [0.115, 0.95], [0.125, 1.1], [0.18, 1.3],
];
export const headPath = (foot = 1.3) => smoothPath(PROFILE.map(([x, y], i) => (i === 0 || i === PROFILE.length - 1 ? [x, foot] : [x, y])), true);

/** A coin struck with a bank's temple front. */
export function templeCoin(): Subject {
  return medal({
    bend: 1.1, relief: 1.25, flat: 0.26,
    height(x, y) {
      const r = hypot(x, y);
      if (r > 1) return NaN;
      const t = atan2(y, x);
      let h = 0.055 * smooth(0.88, 0.91, r) * (1 - 0.6 * smooth(0.975, 1, r));
      if (r > 0.965) h += 0.018 * cos(t * 150);
      if (r > 0.79 && r < 0.87) h += 0.03 * bump((((t / TAU) * 80) % 1 + 1) % 1 - 0.5, (r - 0.83) / 0.07, 0.42, 0.42);
      const slab = (half: number, low: number, high: number, z: number) => { h = max(h, z * smooth(half + 0.012, half, abs(x)) * smooth(low - 0.012, low, y) * smooth(high + 0.012, high, y)); };
      for (let i = 0; i < 4; i++) slab(0.62 - i * 0.045, -0.46 + i * 0.05, -0.418 + i * 0.05, 0.035 + i * 0.012); // steps
      for (let i = 0; i < 6; i++) { // fluted columns
        const u = x + 0.425 - i * 0.17, taper = 0.052 - (y + 0.26) * 0.012;
        if (y > -0.25 && y < 0.19) h = max(h, 0.095 * bump(u, 0, taper, 1) * (0.84 + 0.16 * abs(cos((u / taper) * 5.5))) * smooth(-0.25, -0.24, y) * smooth(0.19, 0.18, y));
        if (abs(u) < 0.075) { if (y > 0.18 && y < 0.225) h = max(h, 0.085); if (y > -0.27 && y < -0.24) h = max(h, 0.08); }
      }
      slab(0.54, 0.235, 0.3, 0.07); slab(0.56, 0.312, 0.338, 0.09);
      const gable = 0.34 + 0.24 * (1 - abs(x) / 0.58), inside = gable - y;
      if (y > 0.34 && inside > 0 && abs(x) < 0.58) h = max(h, inside < 0.045 ? 0.095 : 0.03 + 0.055 * bump(x, y - 0.41, 0.06, 0.06));
      return h + 0.004 * noise(x * 9, y * 9);
    },
  });
}

/* ── Subjects drawn flat ────────────────────────────────────────────── */

type Make = (r: Rand) => Subject;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const cell = (x: number) => x - floor(x + 0.5);
/** Identity of a point in a formula: which material, and which part of the drawing. */
const tag = (material: number, part = 0) => material * 1000 + part + 1;

export const coin: Make = (r) => wheatCoin(1, 0, r.int(1, 99));
export const bankCoin: Make = () => templeCoin();
/** A bust, cut off straight at the neck. */
const bust = (x: number, scale: number, flip = 1) => `<g transform="translate(${x} 0) scale(${flip * scale} ${scale})">${clipped('M-1.2 -1.2H1.2V1.05H-1.2Z', `<path d="${headPath(1.3)}"/>`)}</g>`;
export const head: Make = () => cameo({ parts: [[0, bust(0, 1000)]], extent: [1.0, 1.1], round: 0.42, swell: 0.8, dark: 0.08 });

/** A strip cut from a face: one eye, with its lids and brow. */
export const eye: Make = () => formula((x, y, p) => {
  if (abs(y) > 0.6 || abs(x) > 1) return;
  const X = x * 1.22 + 0.03, Y = -y * 1.22 - 0.17, iris = hypot(X - 0.02, Y + 0.02), open = abs(X) < 1 && Y > upperLid(X) && Y < lowerLid(X);
  p.tone = eyeTone(X, Y); p.v = y + 0.1 * x * x; p.w = x + y * 0.4; p.id = open && iris < 0.44 ? tag(iris < 0.19 ? 3 : 1) : tag(0);
}, [1.01, 0.62]);

/** Two people talking, or a vase. */
export const vase: Make = () => cameo({
  parts: [[1, fill(rectPath(-520, -700, 1040, 1750))], [0, bust(-810, 900) + bust(810, 900, -1)]],
  extent: [1.6, 1.0], round: 0.42, swell: 0.8, dark: 0.1,
});

/** The moon, lit from one side. */
export const moon: Make = (r) => {
  const N = 720, half = 1.02, h = new Float32Array(N * N), salt = r.range(0, 50), light = r.range(0.3, 0.62);
  const at = (i: number) => (i / (N - 1)) * 2 * half - half;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = 0.022 * fbm(at(i) * 5 + salt, at(j) * 5 + salt);
  for (let k = 0; k < 170; k++) {
    const a = r.range(0, TAU), z = r.range(0, 1), q = sqrt(1 - z * z), cx = q * cos(a), cy = q * sin(a), R = 0.022 + 0.17 * r() ** 4, reach = R * 1.5;
    const lo = (v: number) => max(0, floor(((v - reach + half) / (2 * half)) * N)), hi = (v: number) => min(N - 1, floor(((v + reach + half) / (2 * half)) * N) + 1);
    for (let j = lo(cy); j <= hi(cy); j++) for (let i = lo(cx); i <= hi(cx); i++) {
      const x = at(i), y = at(j), s = x * x + y * y;
      if (s > 1) continue;
      const d = sqrt((x - cx) ** 2 + (y - cy) ** 2 + (sqrt(1 - s) - z) ** 2) / R;
      if (d < 1.5) h[j * N + i]! += R * (d < 1 ? 0.42 * (d * d - 1) + 0.12 : 0.12 * (1 - (d - 1) * 2) ** 2);
    }
  }
  const read = (x: number, y: number) => { const u = ((x + half) / (2 * half)) * (N - 1), v = ((y + half) / (2 * half)) * (N - 1), i = min(N - 2, max(0, floor(u))), j = min(N - 2, max(0, floor(v))), a = u - i, b = v - j, k = j * N + i; return (h[k]! * (1 - a) + h[k + 1]! * a) * (1 - b) + (h[k + N]! * (1 - a) + h[k + N + 1]! * a) * b; };
  return formula((x, y, p) => {
    const d = x * x + y * y;
    if (d > 1) return;
    const z = sqrt(1 - d), e = 0.006, here = read(x, y), gx = (read(x + e, y) - here) / e, gy = (read(x, y + e) - here) / e;
    const nx = x - gx * 0.7, ny = y - gy * 0.7, l = hypot(nx, ny, z), lit = max(0, (-0.8 * nx + 0.42 * ny + light * z) / l / 1.05);
    p.tone = clamp(1 - lit * (1.14 - 0.3 * smooth(0.5, 0.66, fbm(x * 1.7 + salt, y * 1.7 + 5))));
    p.v = y + 0.12 * z + gy * 0.02; p.w = x * 0.8 - y * 0.5; p.id = 1;
  }, [half, half]);
};

/** Looking up into a coffered dome. All the light comes from one place. */
export const dome: Make = (r) => {
  const ribs = 28, rings = [0.21, 0.33, 0.47, 0.63, 0.8, 0.97], sun = r.range(1.9, 2.7);
  return formula((x, y, p) => {
    const l = hypot(x, y), a = atan2(-y, x);
    if (l > 1) return;
    p.v = l; p.w = a;
    if (l < 0.155) { p.id = tag(2); p.tone = 0.02; return; }
    if (l < 0.19) { p.id = tag(0, 3); p.tone = 0.35 - 0.3 * cos(a - sun); p.v = a; p.w = l; return; }
    let k = 0;
    while (k < rings.length && l > rings[k]!) k++;
    const s = (a / TAU) * ribs, f = s - floor(s);
    let t = 1 - (0.62 + 0.38 * cos(a - sun) * smooth(0.1, 0.9, l)) * 0.92, part = 1;
    if (k > 0 && k < rings.length) {
      const e = (l - rings[k - 1]!) / (rings[k]! - rings[k - 1]!);
      let depth = 0;
      for (let c = 0; c < 4; c++) { const inset = 0.1 + c * 0.085; if (f > inset && f < 1 - inset && e > inset * 0.9 && e < 1 - inset * 0.9) depth = c + 1; }
      if (depth) {
        const inset = 0.1 + depth * 0.085, left = f < inset, right = f > 1 - inset, top = e < inset * 0.9, foot = e > 1 - inset * 0.9, la = cos(a - sun), lb = sin(a - sun);
        const side = depth < 4 ? (left ? 1 : right ? 2 : top ? 3 : foot ? 4 : 0) : 0;
        t += depth === 4 ? 0.3 : [0, 0.3 * lb + 0.12, 0.12 - 0.3 * lb, 0.16 - 0.35 * la, 0.1 + 0.35 * la][side]!;
        part = 10 + depth + side * 8 + k * 50 + (floor(s) & 1) * 400;
      }
    }
    p.id = tag(0, part); p.tone = clamp(t);
  }, [1.01, 1.01]);
};

/** Three bars that each lie in front of the next. */
export const tribar: Make = () => {
  const S = 9, H = (S * sqrt(3)) / 2;
  return formula((x, y, p) => {
    // Distances from the three sides, in bar widths.
    const X = x * H * 0.66, Y = y * H * 0.66 + H / 3, k = 2 / sqrt(3), a = Y * k, c = (X + S / 2) - Y / sqrt(3), b = S - a - c;
    if (a < 0 || b < 0 || c < 0) return;
    const face = (u: number, v: number, w: number) => (u <= 1 && v >= 1 && v <= S - 1) || (v >= 1 && v <= 2 && u >= 1 && w >= 2);
    const which = face(a, b, c) ? 0 : face(b, c, a) ? 1 : face(c, a, b) ? 2 : -1;
    if (which < 0) return;
    p.tone = [0.14, 0.46, 0.84][which]!; p.v = [a, b, c][which]! * 0.16; p.w = [b, c, a][which]! * 0.16; p.id = tag(0, which);
  }, [0.98, 0.98]);
};

/** Cloth on the loom, coming to an end in loose threads. One thread is a different colour. */
export const weave: Make = (r) => {
  const n = 17, step = 2 / n, warp = Array.from({ length: n + 2 }, () => r.range(0.62, 1.0)), weft = Array.from({ length: n + 2 }, () => [r.range(0.6, 0.98), r.range(0.6, 0.98)] as const), mark = r.int(6, 10);
  return formula((x, y, p) => {
    const i = floor((x + 1) / step), j = floor((y + 1) / step), u = ((x + 1) / step - i) * 2 - 1, v = ((y + 1) / step - j) * 2 - 1;
    if (i < 0 || j < 0 || i >= n || j >= n) return;
    const down = abs(u + 0.12 * sin(y * 9 + i)) < 0.82 && abs(y) < warp[i]!, across = abs(v + 0.12 * sin(x * 9 + j)) < 0.82 && x > -weft[j]![0] && x < weft[j]![1], over = (i + j) % 2 === 0;
    if (!down && !across) return;
    const vertical = down && (!across || over), a = vertical ? u : v, b = vertical ? v : u, crossing = down && across;
    p.tone = clamp(0.12 + 0.4 * a * a + (vertical ? 0.18 * a : -0.18 * a) + (crossing ? 0.5 * smooth(0.45, 1, abs(b)) : 0));
    p.v = vertical ? x + 0.02 * a * a * Math.sign(b) : y; p.w = vertical ? y : x; p.id = tag(!vertical && j === mark ? 2 : vertical ? 0 : 1, vertical ? i : 40 + j);
  }, [1.01, 1.01]);
};

/** Ink folded into a sheet and opened again. */
export const inkblot: Make = (r) => {
  const salt = r.range(0, 200), wing = r.range(0.2, 0.42), foot = r.range(-0.72, -0.5), waist = r.range(-0.12, 0.08);
  const drops = Array.from({ length: 9 }, () => { const a = r.range(-1.5, 1.5), d = r.range(0.72, 0.98); return [d * cos(a), d * sin(a), r.range(0.012, 0.045)] as const; });
  return formula((x, y, p) => {
    const X = abs(x), warp = 0.24 * (fbm(X * 1.9 + salt, y * 1.9) - 0.5), u = X + warp, v = y + 0.3 * (fbm(X * 1.7, y * 1.7 + salt) - 0.5);
    const body = max(0.34 - hypot(u * 1.25 - 0.02, (v - waist) * 0.62), 0.36 - hypot((u - 0.42) * 0.82, (v - wing) * 1.15), 0.24 - hypot((u - 0.26) * 1.05, (v - foot) * 1.25));
    let depth = body + 0.17 * (fbm(X * 5.2 + salt, y * 5.2) - 0.5) + 0.05 * (noise(X * 24, y * 24 + salt) - 0.5);
    for (const [a, b, R] of drops) depth = max(depth, R - hypot(X - a, y - b));
    if (depth < 0) return;
    p.tone = clamp(0.97 - 0.5 * smooth(0.02, 0.22, depth) * smooth(0.35, 0.65, fbm(X * 3 + 40, y * 3 + salt)));
    p.v = y + 0.2 * warp; p.w = x; p.id = tag(0);
  }, [1.02, 1.02]);
};

/** A wax seal, pressed with a star. */
export const seal: Make = (r) => {
  const salt = r.range(0, 60);
  return medal({
    bend: 1.0, relief: 1.3, flat: 0.2, extent: [1.04, 1.04],
    height(x, y) {
      const l = hypot(x, y), t = atan2(y, x), edge = 0.93 + 0.07 * (noise(cos(t) * 1.6 + salt, sin(t) * 1.6 + salt) - 0.5) * 2 + 0.03 * sin(t * 5 + salt);
      if (l > edge) return NaN;
      const bank = 0.17 * smooth(edge, edge - 0.1, l) * smooth(0.6, 0.72, l) + 0.03 * noise(x * 5 + salt, y * 5);
      if (l > 0.68) return bank;
      let h = 0.03 + 0.012 * noise(x * 7, y * 7 + salt);
      if (abs(l - 0.6) < 0.022) h += 0.035 * bump1(l - 0.6, 0.022);
      if (l > 0.42 && l < 0.56) h += 0.045 * bump1(cell((t / TAU) * 24) * 0.17, 0.05) * bump1(l - 0.49, 0.055);
      const star = 0.42 - (sqrt(abs(x)) + sqrt(abs(y))) ** 2 * 0.62;
      if (star > 0) h += min(0.1, star * 0.34);
      return h;
    },
  });
};
const bump1 = (x: number, a: number) => { const q = 1 - (x * x) / (a * a); return q > 0 ? sqrt(q) : 0; };

/** Cards with holes in them: the first thing a machine could remember. */
export const punchcard: Make = (r) => {
  const w = 0.98, h = 0.46, cards = [[0.05, 0.36, -0.17], [-0.05, -0.02, 0.075], [0.06, -0.4, -0.05]].map(([x, y, a], k) => {
    const cols = 26, holes = new Set<number>(), beat = r.int(3, 9);
    for (let i = 0; i < cols; i++) { const count = 1 + (r.chance(0.4) ? 1 : 0); for (let j = 0; j < count; j++) holes.add(i * 10 + (floor((sin(i * 0.31 * beat + j * 2 + k) * 0.5 + 0.5) * 8.9) + j * 3) % 9); }
    return { x: x!, y: y!, c: cos(a!), s: sin(a!), holes, m: k === 1 ? 2 : k === 2 ? 0 : 1 };
  });
  const local = (c: (typeof cards)[number], x: number, y: number) => { const X = x - c.x, Y = y - c.y; return [X * c.c + Y * c.s, Y * c.c - X * c.s] as const; };
  const on = (u: number, v: number) => abs(u) < w && abs(v) < h && u - v > -w - h + 0.13;
  const punched = (c: (typeof cards)[number], u: number, v: number) => { const i = floor((u + w - 0.09) / 0.069), j = floor((h - 0.07 - v) / 0.09); return i >= 0 && i < 26 && j >= 0 && j < 9 && c.holes.has(i * 10 + j) && abs(u + w - 0.09 - (i + 0.5) * 0.069) < 0.021 && abs(h - 0.07 - v - (j + 0.5) * 0.09) < 0.034; };
  return formula((x, y, p) => {
    for (let k = 2; k >= 0; k--) {
      const c = cards[k]!, [u, v] = local(c, x, y);
      if (!on(u, v) || punched(c, u, v)) continue;
      let t = 0.05;
      for (let q = k + 1; q < 3; q++) { const [a, b] = local(cards[q]!, x - 0.035, y + 0.05); if (on(a, b) && !punched(cards[q]!, a, b)) t = 0.5; }
      const row = abs(cell((h - 0.07 - v) / 0.09)) * 0.09, tick = abs(cell((u + w - 0.09) / 0.069 - 0.5)) * 0.069;
      if (row < 0.005 && abs(u) < w - 0.08) t = max(t, 0.5); else if (tick < 0.004 && v > h - 0.05) t = max(t, 0.8);
      p.tone = t; p.v = v * 0.9; p.w = u; p.id = tag(c.m, k); return;
    }
  }, [1.12, 0.95]);
};

/** A shell cut in half: each room a little larger than the last. */
export const shell: Make = (r) => {
  const grow = Math.log(3.1) / TAU, end = TAU * 3.42, wall = 0.965 / exp(grow * end), turn = 0.55, mark = r.int(24, 29);
  return formula((x, y, p) => {
    const X = x + 0.14, Y = y + 0.1, l = hypot(X, Y), t = ((atan2(Y, X) + turn) % TAU + TAU) % TAU;
    if (l < 0.012) return;
    const n = Math.ceil((Math.log(l / wall) / grow - t) / TAU), along = t + n * TAU;
    if (along > end || along < 0) return;
    const outer = wall * exp(grow * along), inner = along - TAU > 0 ? outer / 3.1 : 0, u = (l - inner) / (outer - inner);
    const bow = along + 0.42 * sin(u * PI) - 0.1, room = floor(bow / 0.29), f = bow / 0.29 - room, last = end - 1.95;
    p.v = u * 0.35 + along * 0.02; p.w = along * 0.12;
    if (u > 0.94) { p.tone = 0.72; p.id = tag(3, 1); return; }
    if (along > last) { p.tone = 0.08 + 0.5 * smooth(0.65, 1, u) + 0.25 * smooth(last + 0.35, last, along); p.id = tag(0, 2); return; }
    if (f < 0.08) { p.tone = 0.02; p.id = tag(0, 3); return; }
    p.tone = clamp(0.92 - 0.95 * f + 0.2 * (1 - u)); p.id = tag(room === mark ? 2 : 1, 10 + (room % 40));
  }, [1.12, 1.0]);
};

/** SVG for a tapering branch. */
const limb = (x: number, y: number, a: number, long: number, thick: number, thin: number, bend: number): { d: string; x: number; y: number; a: number } => {
  const left: Pt[] = [], right: Pt[] = [], steps = 6;
  let X = x, Y = y, A = a;
  for (let i = 0; i <= steps; i++) {
    const w = mix(thick, thin, i / steps) / 2;
    left.push([X - sin(A) * w, Y + cos(A) * w]); right.push([X + sin(A) * w, Y - cos(A) * w]);
    if (i < steps) { X += (cos(A) * long) / steps; Y += (sin(A) * long) / steps; A += bend / steps; }
  }
  return { d: path([...left, ...right.reverse()], true), x: X, y: Y, a: A };
};
function branches(r: Rand, x: number, y: number, a: number, long: number, thick: number, depth: number, lift: number, tips: Pt[]): string {
  const b = limb(x, y, a, long, thick, depth ? thick * 0.68 : 2, r.bell() * 0.28 + lift * cos(a) * 0.14);
  if (!depth) { tips.push([b.x, b.y]); return b.d; }
  let d = b.d;
  const count = r.chance(0.28) ? 3 : 2, spread = r.range(0.44, 0.7);
  for (let i = 0; i < count; i++) d += branches(r, b.x, b.y, b.a + (i - (count - 1) / 2) * spread * (count === 3 ? 0.9 : 1.15) + r.bell() * 0.16, long * r.range(0.72, 0.88), thick * (count === 3 ? 0.58 : 0.68), depth - 1, lift, tips);
  return d;
}

/** A bare tree. One leaf is left. */
export const tree: Make = (r) => {
  const tips: Pt[] = [], crown = branches(r, 0, 930, -PI / 2 + r.range(-0.06, 0.06), 440, 125, 7, -1, tips);
  const roots = [-1, -0.45, 0.4, 1].map((s) => limb(s * 22, 900, PI / 2 - s * 1.02, 190 + r.range(0, 60), 66, 3, -s * 0.5).d).join('');
  const last = tips.reduce((a, b) => (b[0] * 0.8 - Math.abs(b[1] + 250) * 0.5 > a[0] * 0.8 - Math.abs(a[1] + 250) * 0.5 ? b : a));
  return cameo({ parts: [[0, fill(crown + roots)], [2, fill(discPath(last[0] + 12, last[1] + 16, 46))]], extent: [1.25, 1.12], round: 0.05, swell: 0.7, dark: 0.3 });
};

/** A shoot, and the roots that had to come first. */
export const sprout: Make = (r) => {
  const leaf = (x: number, y: number, a: number, long: number, wide: number) => {
    const at = (u: number, v: number): Pt => [x + cos(a) * u - sin(a) * v, y + sin(a) * u + cos(a) * v], top: Pt[] = [], low: Pt[] = [], gap = 7;
    for (let i = 0; i <= 20; i++) { const t = i / 20, w = wide * sin(PI * t ** 0.8) ** 0.9 * (1 - 0.25 * t); top.push(at(t * long, -w - gap * (1 - t))); low.push(at(t * long, w * 0.86 + gap * (1 - t))); }
    return path([...top, ...Array.from({ length: 21 }, (_, i) => at((1 - i / 20) * long, -gap * (i / 20) * 0.6))], true) + path([...low, ...Array.from({ length: 21 }, (_, i) => at((1 - i / 20) * long, gap * (i / 20) * 0.6))], true);
  };
  const stem = limb(0, 70, -PI / 2 + 0.06, 540, 44, 26, -0.16), tips: Pt[] = [];
  let roots = '';
  for (const s of [-1, -0.4, 0.15, 0.62, 1.05]) roots += branches(r, s * 12, 95, PI / 2 - s * 0.72, 230, 30, 4, 1, tips);
  const shoot = fill(stem.d + leaf(stem.x, stem.y, -2.62, 560, 150) + leaf(stem.x, stem.y, -0.42 + r.range(-0.08, 0.08), 640, 170) + leaf(stem.x, stem.y + 8, -1.5, 250, 50));
  return cameo({ parts: [[0, shoot], [1, fill(roots)], [2, `<ellipse cx="0" cy="92" rx="92" ry="64" transform="rotate(-14 0 92)"/>`]], extent: [1.05, 1.12], round: 0.1, swell: 0.8, dark: 0.06 });
};

/** A frond made of fronds. */
export const fern: Make = (r) => {
  const curl = r.range(0.42, 0.62), spine: string[] = [];
  let leaves = '';
  const leaflet = (x: number, y: number, a: number, long: number) => {
    const w = long * 0.3, p = (u: number, v: number) => `${Math.round(x + cos(a) * u - sin(a) * v)} ${Math.round(y + sin(a) * u + cos(a) * v)}`;
    return `M${p(0, 0)}C${p(long * 0.25, w * 1.35)} ${p(long * 0.75, w * 1.1)} ${p(long, 0)}C${p(long * 0.75, -w * 1.1)} ${p(long * 0.25, -w * 1.35)} ${p(0, 0)}Z`;
  };
  const frond = (x0: number, y0: number, a0: number, long: number, bend: number, deep: boolean) => {
    const n = deep ? 15 : max(4, Math.round(long / 46));
    let x = x0, y = y0, a = a0;
    for (let i = 0; i < n; i++) {
      const t = i / n, step = (long / n) * (deep ? 1.35 - 0.7 * t : 1), s = limb(x, y, a, step * 1.05, deep ? mix(24, 6, t) : 7, deep ? mix(22, 5, t) : 6, bend / n);
      spine.push(s.d);
      if (i >= (deep ? 2 : 1)) for (const side of [-1, 1]) {
        if (deep) frond(x, y, a + side * mix(1.32, 0.85, t), 640 * (1 - t) ** 0.85 * smooth(-0.1, 0.22, t) + 40, -side * 0.45, false);
        else leaves += leaflet(x, y, a + side * 1.12, (13 + 74 * (1 - t) ** 0.7) * min(1, long / 320 + 0.25));
      }
      x = s.x; y = s.y; a = s.a;
    }
    leaves += leaflet(x, y, a, deep ? 60 : 34);
  };
  frond(-190, 1010, -PI / 2 - 0.12, 1900, curl, true);
  return cameo({ parts: [[0, fill(leaves + spine.join(''))]], extent: [1.0, 1.08], round: 0.025, swell: 0.6, dark: 0.1 });
};

/** Geese going one way, and one going the other. */
export const birds: Make = (r) => {
  const bird = (x: number, y: number, s: number, a: number, flap: number) => {
    const p = (u: number, v: number) => { const X = u * s, Y = v * s; return `${Math.round(x + X * cos(a) - Y * sin(a))} ${Math.round(y + X * sin(a) + Y * cos(a))}`; };
    const near = -0.95 * flap, far = -0.88 * flap;
    const wing = (tip: number, out: number, root: number) => `M${p(root + 0.24, -0.06)}C${p(root + 0.2, tip * 0.45)} ${p(out + 0.24, tip * 0.8)} ${p(out - 0.12, tip * 1.05)}C${p(out - 0.02, tip * 0.72)} ${p(root - 0.26, tip * 0.42)} ${p(root - 0.2, 0.02)}Z`;
    return `M${p(1.08, 0)}C${p(0.98, -0.07)} ${p(0.94, -0.1)} ${p(0.86, -0.08)}C${p(0.7, -0.03)} ${p(0.55, -0.1)} ${p(0.3, -0.14)}C${p(0, -0.17)} ${p(-0.4, -0.1)} ${p(-0.86, -0.02)}L${p(-0.82, 0.08)}C${p(-0.4, 0.16)} ${p(0, 0.19)} ${p(0.3, 0.12)}C${p(0.55, 0.05)} ${p(0.75, 0.05)} ${p(0.9, 0.03)}Z${wing(near, -0.2, 0.06)}${wing(far, 0.36, 0.14)}`;
  };
  const placed: [number, number, number][] = [];
  let d = '';
  for (let tries = 0; placed.length < 19 && tries < 1500; tries++) {
    const t = r(), s = mix(215, 82, t ** 0.8) * r.range(0.88, 1.1), x = mix(-740, 860, t) + r.bell() * 150, y = mix(560, -640, t ** 0.85) + r.bell() * (380 - 130 * t);
    if (placed.some(([a, b, c]) => hypot(a - x, (b - y) * 1.15) < (c + s) * 0.96) || hypot(x + 330, y + 470) < 400) continue;
    placed.push([x, y, s]); d += bird(x, y, s, -0.5 + r.bell() * 0.12, r.pick([1, 0.8, 0.45, -0.5, -0.75]));
  }
  return cameo({ parts: [[0, fill(d)], [2, fill(bird(-330, -470, 235, 2.62, -0.85))]], extent: [1.15, 1.02], round: 0.05, swell: 0.6, dark: 0.3 });
};

/** A pen, and the line it leaves. */
export const quill: Make = (r) => {
  const spine = (t: number): Pt => [mix(-430, 560, t) + 90 * sin(t * PI) , mix(640, -900, t) + 60 * sin(t * PI)], left: Pt[] = [], right: Pt[] = [];
  let barbs = '';
  for (let i = 0; i <= 46; i++) {
    const t = 0.3 + (i / 46) * 0.7, [x, y] = spine(t), [u, v] = spine(t + 0.01), a = atan2(v - y, u - x), wide = 205 * sin(PI * clamp((t - 0.27) / 0.76) ** 0.75) ** 0.62, slit = (k: number) => (((i * 7 + k * 11) % 13) === 0 ? 0.62 : 1);
    left.push([x + sin(a) * wide * 0.72 * slit(0) - cos(a) * wide * 0.5, y - cos(a) * wide * 0.72 * slit(0) - sin(a) * wide * 0.5]);
    right.push([x - sin(a) * wide * slit(1) - cos(a) * wide * 0.6, y + cos(a) * wide * slit(1) - sin(a) * wide * 0.6]);
  }
  const rib = Array.from({ length: 30 }, (_, i) => spine(i / 29)), gap = 9;
  const half = (edge: Pt[], s: number) => path([...edge, ...Array.from({ length: 47 }, (_, i) => { const t = 1 - (i / 46) * 0.7, [x, y] = spine(t); return [x + s * gap, y + s * gap * 0.4] as Pt; })], true);
  barbs += half(left, -1) + half(right, 1);
  const nib = spine(0), shaft: Pt[] = [...rib.map(([x, y], i) => [x - mix(15, 4, i / 29), y - 3] as Pt), ...rib.reverse().map(([x, y], i) => [x + mix(4, 15, i / 29), y + 3] as Pt)];
  const tip = path([[nib[0] - 16, nib[1] - 6], [nib[0] + 17, nib[1] + 8], [nib[0] - 74, nib[1] + 128]], true), start: Pt = [nib[0] - 74, nib[1] + 128], line: Pt[] = [];
  for (let i = 0; i <= 60; i++) { const t = i / 60; line.push([start[0] + 1240 * t + 130 * sin(t * 15) * (1 - t), start[1] + 74 * sin(t * 15 + 1.2) * (1 - t) ** 0.7 - 74 * sin(1.2) + 60 * t]); }
  return cameo({ parts: [[0, fill(barbs) + fill(path(shaft, true)) + fill(tip)], [2, stroke(smoothPath(line), 20 + r.range(0, 4))]], extent: [1.05, 1.08], round: 0.12, swell: 1.5, dark: 0.05 });
};

/** A town from above, with one house marked. */
export const town: Make = (r) => {
  const blocks: Pt[][] = [], spin = r.range(0.1, 0.6);
  const area = (q: Pt[]) => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]!; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  const cut = (q: Pt[], x: number, y: number, nx: number, ny: number, gap: number) => [1, -1].map((s) => {
    const out: Pt[] = [];
    q.forEach((a, i) => { const b = q[(i + 1) % q.length]!, da = s * ((a[0] - x) * nx + (a[1] - y) * ny) - gap / 2, db = s * ((b[0] - x) * nx + (b[1] - y) * ny) - gap / 2; if (da >= 0) out.push(a); if (da * db < 0) { const t = da / (da - db); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } });
    return out;
  });
  const split = (q: Pt[]) => {
    const A = area(q);
    if (q.length < 3 || A < 2600) return;
    if (A < 15500 * (1 + 0.6 * sin(q[0]![0] * 0.03))) { blocks.push(q); return; }
    let at = 0, long = 0;
    q.forEach((a, i) => { const b = q[(i + 1) % q.length]!, l = hypot(b[0] - a[0], b[1] - a[1]); if (l > long) { long = l; at = i; } });
    const a = q[at]!, b = q[(at + 1) % q.length]!, t = r.range(0.38, 0.62), j = r.bell() * 0.1, dx = (b[0] - a[0]) / long, dy = (b[1] - a[1]) / long;
    for (const half of cut(q, mix(a[0], b[0], t), mix(a[1], b[1], t), dx - j * dy, dy + j * dx, A > 6e5 ? 46 : A > 1.5e5 ? 30 : A > 4e4 ? 17 : 8)) split(half);
  };
  split([[-1300, -1300], [1300, -1300], [1300, 1300], [-1300, 1300]].map(([x, y]) => [x! * cos(spin) - y! * sin(spin), x! * sin(spin) + y! * cos(spin)] as Pt));
  const river = (y: number) => 120 + 190 * sin(y / 420 + spin * 5) + y * 0.18, middle = (q: Pt[]): Pt => [q.reduce((s, a) => s + a[0], 0) / q.length, q.reduce((s, a) => s + a[1], 0) / q.length];
  const kept = blocks.filter((q) => { const m = middle(q); return q.every(([x, y]) => Math.abs(x - river(y)) > 66) && hypot(m[0], m[1]) < 960 && hypot(m[0] + 420, m[1] + 180) > 150; });
  const home = kept.reduce((a, b) => { const s = (q: Pt[]) => { const m = middle(q); return hypot(m[0] - 470, m[1] - 260); }; return s(b) < s(a) ? b : a; });
  const bridges = [-430, 180, 640].map((y) => path([[river(y) - 92, y - 13], [river(y) + 92, y - 25], [river(y) + 92, y + 5], [river(y) - 92, y + 17]], true)).join('');
  return cameo({ parts: [[0, fill(kept.filter((q) => q !== home).map((q) => path(q, true)).join('') + bridges)], [2, fill(path(home, true))]], extent: [1.02, 1.02], round: 0.035, swell: 0.4, dark: 0.32 });
};

/** A chip and the roads that lead to it. One of them is in use. */
export const chip: Make = (r) => {
  let roads = '', live = '', pads = '';
  const per = 9, half = 330, mark = r.int(0, 35);
  for (let side = 0; side < 4; side++) for (let i = 0; i < per; i++) {
    const o = (i - (per - 1) / 2) * 66, spread = (i - (per - 1) / 2) * r.range(24, 38), first = 90 + Math.abs(i - (per - 1) / 2) * 34, far = r.range(820, 960), q: Pt[] = [[half - 20, o], [half + first, o], [half + first + Math.abs(spread), o + spread], [far, o + spread]];
    const turn = ([x, y]: Pt): Pt => (side === 0 ? [x, y] : side === 1 ? [-y, x] : side === 2 ? [-x, -y] : [y, -x]), e = turn(q[3]!), d = stroke(path(q.map(turn)), 19), dot = fill(discPath(e[0], e[1], 28));
    if (side * per + i === mark) live = d + dot; else { roads += d; pads += dot; }
  }
  const body = fill(`${rectPath(-half, -half, half * 2, half * 2)}`), core = `<path d="${rectPath(-190, -190, 380, 380)}${rectPath(-150, -150, 300, 300)}" fill-rule="evenodd"/>${fill(rectPath(-118, -118, 236, 236))}`;
  return cameo({ parts: [[0, roads + pads], [2, live], [1, body], [3, core]], extent: [1.02, 1.02], round: 0.03, swell: 0.5, dark: 0.1 });
};
