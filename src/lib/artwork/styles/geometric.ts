import type { Proof } from '../primitives.ts';
import { per } from '../composition.ts';
import { type Surface, extentOf, fit, hypot, materialOf, widthOf } from '../relief.ts';
import { type Rand, lattice } from '../seed.ts';
import { at, dashes, discPath, fill, group, n, path, rectPath, stroke } from '../svg.ts';
import type { Hex, Pt } from '../types.ts';
import { type Job, type Press, ends, flat, poster } from './press.ts';

/** A shape between a circle (0) and a square (1). */
export function squircle(x: number, y: number, r: number, square: number): string {
  if (square > 0.985) return path([[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]], true);
  const n = 2 / Math.max(0.02, 1 - square), pts: Pt[] = [];
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * Math.PI * 2, a = Math.cos(t), b = Math.sin(t);
    pts.push([x + r * Math.sign(a) * Math.abs(a) ** (2 / n), y + r * Math.sign(b) * Math.abs(b) ** (2 / n)]);
  }
  return path(pts, true);
}

/** Small round coins grow and square off along a compounding curve until they are cells on a screen. One stays a coin. */
export function coinsToCells(p: Proof, r: Rand): void {
  const { f, w, h, palette: c } = p, L = f.line;
  p.lay(c.paper);
  const q = f.min / per(f, { square: 9, featured: 8, header: 7 }), cols = Math.ceil(w / q), rows = Math.round(h / q), oy = (h - rows * q) / 2;
  const curve = (x: number) => per(f, { square: 0.13, featured: 0.12, header: 0.1 }) * 2 ** (x * per(f, { square: 2.75, featured: 2.9, header: 3.1 }));
  const odd = { i: Math.round(cols * per(f, { square: 0.7, featured: 0.72, header: 0.74 })) - 1, j: 0 };
  odd.j = Math.max(1, Math.min(rows - 2, Math.round(rows * (1 - curve((odd.i + 0.5) / cols)) + 0.6)));
  let dark = '', soft = '';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (i === odd.i && j === odd.j) continue;
    const u = (i + 0.5) / cols, v = 1 - (j + 0.5) / rows, x = (i + 0.5) * q, y = oy + (j + 0.5) * q;
    const t = Math.max(0, Math.min(1, 0.5 + (curve(u) - v) * 1.5)), size = (0.13 + 0.335 * t ** 1.15) * q, shape = Math.max(0, Math.min(1, (t - 0.42) / 0.4));
    if (t > 0.3 && r.chance(0.14)) soft += squircle(x, y, size, shape); else dark += squircle(x, y, size, shape);
  }
  p.draw(fill(dark + soft), { color: c.second, tooth: 0.2, shift: [4.5 * L, 3 * L], alpha: 0.9 });
  p.draw(fill(dark), { color: c.ink, tooth: 0.14 });
  const x = (odd.i + 0.5) * q, y = oy + (odd.j + 0.5) * q, big = 0.45 * q;
  p.draw(fill(discPath(x, y, big)), { color: c.accent, tooth: 0.1 });
  p.draw(stroke(discPath(x, y, big * 0.8), 2 * L), { color: c.paper, tooth: 0.1 });
}

/* ── The press: any subject, cut to a grid ──────────────────────────── */

const { floor, max, min, round } = Math;

/** The shapes a square tile can be cut to: a test on the unit square, and its outline. */
const CUTS: { has: (u: number, v: number) => boolean; d: (x: number, y: number, s: number) => string }[] = [
  { has: (u, v) => u + v < 1, d: (x, y, s) => path([[x, y], [x + s, y], [x, y + s]], true) },
  { has: (u, v) => u + v > 1, d: (x, y, s) => path([[x + s, y], [x + s, y + s], [x, y + s]], true) },
  { has: (u, v) => u > v, d: (x, y, s) => path([[x, y], [x + s, y], [x + s, y + s]], true) },
  { has: (u, v) => u < v, d: (x, y, s) => path([[x, y], [x + s, y + s], [x, y + s]], true) },
  { has: (u, v) => hypot(u, v) < 1, d: (x, y, s) => `M${n(x)} ${n(y)}h${n(s)}A${n(s)} ${n(s)} 0 0 1 ${n(x)} ${n(y + s)}Z` },
  { has: (u, v) => hypot(1 - u, v) < 1, d: (x, y, s) => `M${n(x + s)} ${n(y)}v${n(s)}A${n(s)} ${n(s)} 0 0 1 ${n(x)} ${n(y)}Z` },
  { has: (u, v) => hypot(1 - u, 1 - v) < 1, d: (x, y, s) => `M${n(x + s)} ${n(y + s)}h${n(-s)}A${n(s)} ${n(s)} 0 0 1 ${n(x + s)} ${n(y)}Z` },
  { has: (u, v) => hypot(u, 1 - v) < 1, d: (x, y, s) => `M${n(x)} ${n(y + s)}v${n(-s)}A${n(s)} ${n(s)} 0 0 1 ${n(x + s)} ${n(y + s)}Z` },
  { has: (u) => u < 0.5, d: (x, y, s) => rectPath(x, y, s / 2, s) },
  { has: (u) => u > 0.5, d: (x, y, s) => rectPath(x + s / 2, y, s / 2, s) },
  { has: (_, v) => v < 0.5, d: (x, y, s) => rectPath(x, y, s, s / 2) },
  { has: (_, v) => v > 0.5, d: (x, y, s) => rectPath(x, y + s / 2, s, s / 2) },
];
const SUB = 4;
const PLACED = CUTS.map((cut) => { let bits = 0; for (let j = 0; j < SUB; j++) for (let i = 0; i < SUB; i++) if (cut.has((i + 0.5) / SUB, (j + 0.5) / SUB)) bits |= 1 << (j * SUB + i); return bits; });

/** What a small square of the subject is: 0 nothing, 1 light, 2 half-tone, 3 dark, 4 the part that carries the idea. */
function classify(s: Surface, x: number, y: number, size: number): number {
  const W = widthOf(s), { ss } = s, votes = [0, 0, 0, 0, 0], step = max(1, floor((size * ss) / 6));
  for (let Y = floor((y - s.y) * ss); Y < (y + size - s.y) * ss; Y += step) for (let X = floor((x - s.x) * ss); X < (x + size - s.x) * ss; X += step) {
    if (X < 0 || Y < 0 || X >= W || Y >= s.h * ss) { votes[0]!++; continue; }
    const q = Y * W + X, id = s.id[q]!, t = s.tone[q]!;
    votes[id <= 0 ? 0 : t > 0.68 ? 3 : materialOf(id) === 2 ? 4 : t > 0.38 ? 2 : 1]!++;
  }
  return votes.indexOf(max(...votes));
}

/** Cut-paper tiles fitted to the subject. One has come out. */
function missing({ p, r, subject }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min, { pale, deep } = ends(p);
  const ground = r.weighted([pale, c.second, deep], (g) => (g === pale ? 3 : g === c.second ? 4 : 3)), turn = r.range(11, 24) * (r.chance(0.5) ? 1 : -1), prefer = r.range(-0.5, 0.5);
  const base = p.lay(ground);
  const colors: Record<number, Hex> = ground === pale ? { 1: p.tint(pale, '#FFFFFF', 0.65), 2: c.second, 3: deep, 4: c.accent } : ground === deep ? { 1: pale, 2: c.second, 3: p.tint(deep, c.second, 0.36), 4: c.accent } : { 1: pale, 2: p.tint(c.second, deep, 0.36), 3: deep, 4: c.accent };
  const cells = per(f, { square: 24, featured: 23, header: 22, portrait: 24 }), q = u / cells, cols = Math.ceil(w / q), rows = round(h / q), oy = (h - rows * q) / 2, gap = max(0.6, 0.045 * q);
  let grid = '';
  for (let i = 1; i < cols; i++) grid += `M${n(i * q)} 0V${h}`;
  for (let j = 1; j < rows; j++) grid += `M0 ${n(oy + j * q)}H${w}`;
  p.draw(stroke(grid, 0.7 * L), { only: base, alpha: 0.13 });
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.09, 0.09, 0.82, 0.82], featured: [0.36, 0.08, 0.5, 0.84], header: [0.42, 0.07, 0.42, 0.86] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), s = subject(f, place, 1);

  // Which shape and which two papers come closest to each square of the picture.
  const whole = new Uint8Array(cols * rows), pieces: Record<number, string> = { 1: '', 2: '', 3: '', 4: '' }, over: Record<number, string> = { 1: '', 2: '', 3: '', 4: '' }, taken = new Uint8Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * q, y = oy + j * q, got: number[] = [], votes = [0, 0, 0, 0, 0];
    for (let b = 0; b < SUB; b++) for (let a = 0; a < SUB; a++) { const k = classify(s, x + (a * q) / SUB, y + (b * q) / SUB, q / SUB); got.push(k); votes[k]!++; }
    const order = [0, 1, 2, 3, 4].sort((a, b) => votes[b]! - votes[a]! || a - b), A = order[0]!, B = order[1]!;
    if (votes[A]! >= 14) { whole[j * cols + i] = A; if (A) taken[j * cols + i] = 1; continue; }
    let best = 99, cut = 0, piece = B, back = A;
    for (const [X, Y] of [[A, B], [B, A]] as const) if (X) PLACED.forEach((bits, k) => { let miss = 0; for (let m = 0; m < 16; m++) { const want = bits & (1 << m) ? X : Y; if (got[m] !== want) miss++; } if (miss < best) { best = miss; cut = k; piece = X; back = Y; } });
    if (A && votes[A]! + votes[0]! >= 16 && votes[0]! <= 2) { whole[j * cols + i] = A; taken[j * cols + i] = 1; continue; }
    if (back) pieces[back] += rectPath(x + gap, y + gap, q - 2 * gap, q - 2 * gap);
    over[piece] += CUTS[cut]!.d(x + gap, y + gap, q - 2 * gap);
    taken[j * cols + i] = 1;
  }
  // The tile that has come out: a plain two by two block near the part that matters.
  const e = extentOf(subject), aim: Pt = e.mark ? [place.x + e.mark[0] * place.size, place.y + e.mark[1] * place.size] : [place.x + ((e.left + e.right) * 0.5 * place.size + prefer * u * 0.5), place.y + (e.top * 0.6 + e.bottom * 0.4) * place.size];
  interface Tile { i: number; j: number; k: number; color: number }
  const tiles: Tile[] = [], used = new Uint8Array(cols * rows);
  const middle = (t: Tile): Pt => [(t.i + t.k / 2) * q, oy + (t.j + t.k / 2) * q];
  const plain = (i: number, j: number, k: number) => {
    const color = i + k <= cols && j + k <= rows ? whole[j * cols + i]! : 0;
    for (let b = 0; b < k && color; b++) for (let a = 0; a < k; a++) if (whole[(j + b) * cols + i + a] !== color || used[(j + b) * cols + i + a]) return 0;
    return color;
  };
  const claim = (i: number, j: number, k: number) => { for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) used[(j + b) * cols + i + a] = 1; };
  let gone: Tile | undefined, nearest = 1e9;
  for (const k of [2, 1]) { if (!gone) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const t: Tile = { i, j, k, color: plain(i, j, k) }, [x, y] = middle(t), far = hypot(x - aim[0], y - aim[1]); if (t.color && far < nearest) { nearest = far; gone = t; } } }
  if (gone) claim(gone.i, gone.j, gone.k);
  // Join the other plain squares of one colour into larger tiles.
  for (const k of [4, 2, 1]) for (let j = 0; j < rows; j += k) for (let i = 0; i < cols; i += k) { const color = plain(i, j, k); if (color) { claim(i, j, k); tiles.push({ i, j, k, color }); } }
  for (const t of tiles) pieces[t.color] += rectPath(t.i * q + gap, oy + t.j * q + gap, t.k * q - 2 * gap, t.k * q - 2 * gap);
  for (const k of [3, 2, 1, 4]) if (pieces[k]) p.lay(colors[k]!, fill(pieces[k]), { shadow: 0.55, grain: 0.8 });
  for (const k of [3, 2, 1, 4]) if (over[k]) p.lay(colors[k]!, fill(over[k]), { shadow: 0.3, grain: 0.8 });
  if (!gone) return;
  const [gx, gy] = middle(gone), size = gone.k * q, reach = Math.ceil(gone.k * 0.9);
  let spot: Pt = [gx, gy], best = 1e9;
  for (let j = reach; j < rows - reach; j++) for (let i = reach; i < cols - reach; i++) {
    const x = (i + 0.5) * q, y = oy + (j + 0.5) * q, far = hypot(x - gx, y - gy);
    if (far >= best || far < size * 1.5) continue;
    let free = true;
    for (let b = -reach; b <= reach && free; b++) for (let a = -reach; a <= reach; a++) if (taken[(j + b) * cols + i + a]) { free = false; break; }
    if (free) { best = far; spot = [x, y]; }
  }
  p.draw(stroke(rectPath(gx - size / 2 + gap, gy - size / 2 + gap, size - 2 * gap, size - 2 * gap), 1.3 * L, dashes(3 * L, 4 * L)), { tooth: 0 });
  if (best < 1e9) p.lay(gone.color === 4 ? (ground === pale ? deep : pale) : c.accent, group(fill(rectPath(-size / 2, -size / 2, size, size)), at(spot[0], spot[1], 1, turn)), { shadow: 1.2 });
}

/** A poster sliced into strips that have slid out of line. One has been pulled further than the rest. */
function shift({ p, r, subject }: Job): void {
  const { f, w, h, palette: c } = p, u = f.min, { pale, deep } = ends(p);
  const night = r.chance(0.35), count = per(f, { square: 9, featured: 8, header: 7, portrait: 11 }), sway = r.range(0.028, 0.045) * u, start = r.range(0, 6), way = r.chance(0.5) ? 1 : -1, pull = r.range(0.17, 0.23) * u * way, high = r.range(0.36, 0.6);
  p.lay(c.accent);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.1, 0.09, 0.8, 0.82], featured: [0.36, 0.08, 0.48, 0.84], header: [0.41, 0.07, 0.42, 0.86] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), e = extentOf(subject);
  const strip = h / count, y = e.mark ? place.y + e.mark[1] * place.size : place.y + (e.top + (e.bottom - e.top) * high) * place.size, odd = max(1, min(count - 2, floor(y / strip)));
  const move = (k: number) => round(k === odd ? pull : sway * Math.sin(start + k * 2.2));
  const bands = (even: number) => { let d = ''; for (let k = 0; k < count; k++) if (k % 2 === even) d += rectPath(k === odd ? (way > 0 ? pull : -60) : -60, k * strip, k === odd ? w + (way > 0 ? 60 : pull + 60) : w + 120, strip + 0.6); return fill(d); };
  const ground = night ? deep : c.second, other = night ? p.tint(deep, c.second, 0.14) : p.tint(c.second, pale, 0.16);
  p.lay(ground, bands(0), { shadow: 0.9 });
  p.lay(other, bands(1), { shadow: 0.9 });
  const s = subject(f, place), t = poster(p, s, 0.36, 0.64);
  const slide = (a: Uint8Array) => { const out = new Uint8Array(a.length); for (let Y = 0; Y < h; Y++) { const m = move(min(count - 1, floor(Y / strip))); for (let X = max(0, m); X < min(w, w + m); X++) out[Y * w + X] = a[Y * w + X - m]!; } return out; };
  const mid = t.mid.map((v, i) => max(0, v - t.mark[i]!));
  p.print(slide(t.all), { color: pale, tooth: 0.12 });
  p.print(slide(mid), { color: night ? c.second : p.tint(c.second, deep, 0.42), tooth: 0.2 });
  p.print(slide(t.mark), { color: c.accent, tooth: 0.15 });
  p.print(slide(t.dark), { color: night ? p.tint(deep, '#000000', 0.25) : deep, tooth: 0.2 });
}

/** A patchwork that halves as it goes. The subject keeps its shape at every size but one tile breaks the scheme. */
function density({ p, r, subject }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, { pale, deep } = ends(p);
  const salt = r.int(1, 900), corner = r.int(0, 3), start = r.int(0, 2);
  interface Tile { x: number; y: number; s: number; key: number }
  const tiles: Tile[] = [];
  const quilt = (x: number, y: number, s: number, depth: number, key: number) => {
    // Two thirds for one large tile, and a border of five small ones.
    const q = s / 3, right = corner & 1, low = corner >> 1;
    tiles.push({ x: x + (right ? q : 0), y: y + (low ? q : 0), s: q * 2, key });
    let k = 0;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const inBig = (right ? i >= 1 : i < 2) && (low ? j >= 1 : j < 2);
      if (inBig) continue;
      k++;
      const far = i === (right ? 0 : 2) && j === (low ? 0 : 2);
      if (far && depth > 0) quilt(x + i * q, y + j * q, q, depth - 1, key * 7 + k); else tiles.push({ x: x + i * q, y: y + j * q, s: q, key: key * 7 + k });
    }
  };
  if (w <= h * 1.05) { quilt(0, corner >> 1 ? h - w : 0, w, 1, 1); const rest = h - w; if (rest > 1) for (let i = 0; i < w / rest; i++) tiles.push({ x: i * rest, y: corner >> 1 ? 0 : w, s: rest, key: 60 + i }); } else {
    // One full square, then columns that halve and halve again.
    tiles.push({ x: w - h, y: 0, s: h, key: 1 });
    let x = w - h, s = h / 2, k = 2, twice = w / h > 2;
    while (x > 0 && s > 6) { x -= s; for (let j = 0; j * s < h - 1; j++) tiles.push({ x, y: j * s, s, key: k++ }); if (twice) twice = false; else s /= 2; }
  }
  const pairs: [Hex, Hex, Hex, Hex][] = [[c.second, pale, p.tint(c.second, deep, 0.42), deep], [deep, pale, c.second, p.tint(deep, '#000000', 0.2)], [pale, p.tint(pale, '#FFFFFF', 0.6), c.second, deep]];
  const shade = (t: Tile) => (t.key === 1 ? start : (start + 1 + floor(lattice(t.key, salt) * 2 + (t.key % 2))) % 3), groundOf = tiles.map(shade), small = tiles.map((t, i) => [t, i] as const).filter(([t]) => t.key !== 1);
  const stamps = small.filter(([t]) => lattice(t.key + 40, salt) < 0.5), sizes = [...new Set(small.map(([t]) => t.s))].sort((a, b) => b - a), odd = (stamps.filter(([t]) => t.s === sizes[0]).sort((a, b) => lattice(a[0].key, salt + 3) - lattice(b[0].key, salt + 3))[0] ?? stamps[0] ?? small[0])!;
  p.lay(pale);
  for (const k of [0, 1, 2]) { const d = tiles.map((t, i) => (groundOf[i] === k && i !== odd[1] ? rectPath(t.x, t.y, t.s + 0.5, t.s + 0.5) : '')).join(''); if (d) p.lay(pairs[k]![0], fill(d), { shadow: 0 }); }
  p.lay(c.accent, fill(rectPath(odd[0].x, odd[0].y, odd[0].s + 0.5, odd[0].s + 0.5)), { shadow: 0 });
  // Between the stamps, plain cut shapes.
  const shapes: Record<number, string> = { 0: '', 1: '', 2: '' }, shapeInk = [deep, c.second, c.second] as const;
  for (const [t, i] of small) if (i !== odd[1] && !stamps.some((q) => q[1] === i)) shapes[groundOf[i]!] += CUTS[floor(lattice(t.key + 9, salt) * 8)]!.d(t.x, t.y, t.s);
  for (const k of [0, 1, 2]) if (shapes[k]) p.draw(fill(shapes[k]), { color: shapeInk[k]!, tooth: 0.2 });
  // The subject, at every size it fits.
  const print = (t: Tile, k: number, accent: boolean) => {
    const m = t.key === 1 ? 0.075 : 0.12, s = subject(f, fit(subject, t.x + t.s * m, t.y + t.s * m, t.s * (1 - 2 * m), t.s * (1 - 2 * m))), [, light, mid, dark] = pairs[k]!;
    if (accent) flat(p, s, { light: pale, mid: p.tint(c.accent, pale, 0.45), dark: deep }, { tooth: 0.15 }); else flat(p, s, { light, mid, dark, mark: c.accent }, { tooth: 0.15 });
  };
  print(tiles.find((t) => t.key === 1)!, start, false);
  for (const [t, i] of stamps) if (t.s > 14 * L) print(t, groundOf[i]!, i === odd[1]);
}

export const TILE_LAYOUTS = ['missing', 'shift', 'density'] as const;
export const cutTiles: Press = (job) => ({ missing, shift, density })[job.layout as (typeof TILE_LAYOUTS)[number]](job);
