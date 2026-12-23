import type { Frame } from '../composition.ts';
import { isDark } from '../palettes.ts';
import type { InkOptions, Proof } from '../primitives.ts';
import { type Place, type Subject, type Surface, extentOf, hypot, silhouette, widthOf } from '../relief.ts';
import { type Rand, fbm, lattice, noise } from '../seed.ts';
import { discPath, fill, rectPath, stroke } from '../svg.ts';
import { distance } from '../textures.ts';
import type { Hex, Pt } from '../types.ts';

/**
 * What the seven styles share. Each style is a press: hand it any subject and
 * it prints that subject its own way, in several arrangements.
 */

const { abs, cos, floor, max, min, round, sin, sqrt } = Math;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export type Paperwork = 'ledger' | 'graph' | 'manuscript' | 'survey' | 'polar' | 'cards';

export interface Job {
  p: Proof;
  /** Decisions about the arrangement. Draw the same number from it in every format. */
  r: Rand;
  layout: string;
  subject: Subject;
  /** The subject of an essay's second theme, when it has one. */
  guest?: Subject;
  /** Which palette colour each part of the subject takes. */
  fills: Partial<Record<number, 'second' | 'accent'>>;
  /** The kind of document that belongs with this field. */
  paperwork: Paperwork;
}
export type Press = (job: Job) => void;

/** Nothing on this subject takes the accent, or so little of it that a small picture would lose it. The arrangement then brings the one marked detail itself. */
export const isPlain = ({ subject, fills }: Pick<Job, 'subject' | 'fills'>) => extentOf(subject).share < 0.007 && fills[0] !== 'accent';

/**
 * One way to bring it: a disc of the accent laid over the subject at the place
 * to look, on which the style prints that part again. `tone` turns the
 * subject's tone into one that leaves the colour showing.
 */
export function lens(p: Proof, subject: Subject, s: Surface, place: Place, R: number): { only: number; keep: (x: number, y: number) => boolean; dark: boolean } {
  const { look } = extentOf(subject), { pale, deep } = ends(p), { accent } = p.palette, dark = isDark(accent), x = place.x + look[0] * place.size, y = place.y + look[1] * place.size, all = silhouette(p, s);
  const only = p.lay(accent, p.shade((i, j) => R - hypot(i - x, j - y) + 0.5).map((v, i) => min(v, all[i]!)), { shadow: 0, ink: dark ? pale : deep });
  return { only, keep: (i, j) => hypot(i - x, j - y) < R + 1, dark };
}

/** Flat colours for a subject's parts, on a given ground. */
export function spotsOn(p: Proof, fills: Job['fills'], ground: Hex): Partial<Record<number, Hex>> {
  const c = p.palette, out: Partial<Record<number, Hex>> = {};
  for (const [part, role] of Object.entries(fills)) out[Number(part)] = role === 'second' && ground === c.second ? p.tint(c.second, c.paper, 0.45) : c[role!];
  return out;
}

/** The light and the dark end of a palette, whichever of them is the paper. */
export const ends = (p: Proof): { pale: Hex; deep: Hex } => { const { paper, ink } = p.palette; return isDark(paper) ? { pale: ink, deep: paper } : { pale: paper, deep: ink }; };

/* ── Edges and masks ────────────────────────────────────────────────── */

/** A tear between two points. */
export function tear(salt: number, a: Pt, b: Pt, rough: number): Pt[] {
  const long = hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / long, ny = (b[0] - a[0]) / long, unit = rough * 9, out: Pt[] = [];
  for (let d = 0; d <= long; d += max(1.5, rough * 0.22)) {
    const t = d / long, u = d / unit, off = rough * (2.6 * (noise(u * 0.32, salt) - 0.5) + 1.5 * (noise(u * 1.1, salt + 9) - 0.5) + 0.75 * (noise(u * 4.1, salt + 21) - 0.5) + 0.4 * (noise(u * 12, salt + 33) - 0.5));
    out.push([mix(a[0], b[0], t) + nx * off, mix(a[1], b[1], t) + ny * off]);
  }
  return out;
}

/** Distance in pixels from every point outside a mask to the mask. */
export const outside = (mask: Uint8Array, w: number, h: number) => distance((i) => mask[i]! < 128, w, h);
export const inside = (mask: Uint8Array, w: number, h: number) => distance((i) => mask[i]! >= 128, w, h);

/** A mask with a margin of `by` pixels all round, as scissors leave. */
export function grown(mask: Uint8Array, w: number, h: number, by: number): Uint8Array {
  const d = outside(mask, w, h), out = new Uint8Array(mask.length);
  for (let i = 0; i < out.length; i++) out[i] = max(mask[i]!, clamp(by - d[i]! + 0.5) * 255);
  return out;
}

/** Coverage split by tone: `dark` where the subject is in shade, `mid` where it is half lit, `all` everywhere it is. */
export function poster(p: Proof, s: Surface, low = 0.34, high = 0.62): { all: Uint8Array; mid: Uint8Array; dark: Uint8Array; mark: Uint8Array } {
  const all = silhouette(p, s), mid = new Uint8Array(all.length), dark = new Uint8Array(all.length), mark = new Uint8Array(all.length), W = widthOf(s), { ss } = s;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const i = (y + s.y) * p.w + x + s.x;
    if (!all[i]) continue;
    let a = 0, b = 0, m = 0;
    for (let j = 0; j < ss; j++) for (let k = 0; k < ss; k++) { const q = (y * ss + j) * W + x * ss + k, id = s.id[q]!; if (id <= 0) continue; const t = s.tone[q]!; if (t > high) b++; else if (t > low) a++; if (floor(((id - 1) % 100000) / 1000) === 2) m++; }
    const k = 255 / (ss * ss);
    mid[i] = min(255, a * k); dark[i] = min(255, b * k); mark[i] = min(255, m * k);
  }
  return { all, mid, dark, mark };
}

/** Rolling ground, 0..1. Two turned copies of the noise, so its square lattice never shows in a contour. */
export const hills = (x: number, y: number) => clamp(0.5 + 0.68 * (fbm(x * 0.8 - y * 0.6, x * 0.6 + y * 0.8) + fbm(x * 0.36 + y * 0.93 + 40, y * 0.36 - x * 0.93 + 17) - 1));

/** Prints a subject in flat inks, as a poster is printed. Any ink can be left out. */
export function flat(p: Proof, s: Surface, inks: { light?: Hex; mid?: Hex; dark?: Hex; mark?: Hex }, o: InkOptions & { low?: number; high?: number } = {}): void {
  const t = poster(p, s, o.low, o.high);
  if (inks.light) p.print(t.all, { ...o, color: inks.light });
  if (inks.mark) p.print(t.mark, { ...o, color: inks.mark });
  if (inks.mid) p.print(inks.mark ? t.mid.map((v, i) => max(0, v - t.mark[i]!)) : t.mid, { ...o, color: inks.mid });
  if (inks.dark) p.print(t.dark, { ...o, color: inks.dark });
}

/** Tone at page resolution, 0 bright to 1 dark, with a given value where the subject is not. */
export function toneField(p: Proof, s: Surface, empty = 0): Float32Array {
  const out = new Float32Array(p.w * p.h).fill(empty), W = widthOf(s), { ss } = s, k = 1 / (ss * ss);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    let sum = 0, any = false;
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { const q = (y * ss + j) * W + x * ss + i; if (s.id[q]! > 0) { sum += s.tone[q]!; any = true; } else sum += empty; }
    if (any) out[(y + s.y) * p.w + x + s.x] = sum * k;
  }
  return out;
}

/** Means over squares of a field, at the same cost whatever their size (a summed-area table). Beyond the page it is `empty`. */
export function averager(field: ArrayLike<number>, w: number, h: number, empty = 0): (x: number, y: number, size: number) => number {
  const W = w + 1, t = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += field[y * w + x]!; t[(y + 1) * W + x + 1] = t[y * W + x + 1]! + row; } }
  return (x, y, size) => {
    const x0 = round(x), y0 = round(y), x1 = max(x0 + 1, round(x + size)), y1 = max(y0 + 1, round(y + size)), a = clamp(x0, 0, w), b = clamp(y0, 0, h), c = clamp(x1, 0, w), d = clamp(y1, 0, h), full = (x1 - x0) * (y1 - y0);
    return (t[d * W + c]! - t[b * W + c]! - t[d * W + a]! + t[b * W + a]! + empty * (full - (c - a) * (d - b))) / full;
  };
}

/** Lines of equal height through a field, at an even weight however steep it is. */
export function contours(p: Proof, field: Float32Array, step: number, weight: (level: number) => number): Uint8Array {
  const { w, h } = p, out = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = field[i]! / step;
    if (!Number.isFinite(v)) continue;
    const gx = (field[i + 1]! - field[i - 1]!) / (2 * step), gy = (field[i + w]! - field[i - w]!) / (2 * step), g = sqrt(gx * gx + gy * gy);
    if (!(g > 1e-5) || g > 1.2) continue;
    const level = round(v), d = abs(v - level) / g, half = weight(level) / 2;
    if (d < half + 0.5) out[i] = 255 * clamp(half - d + 0.5);
  }
  return out;
}

/** Dots on a turned grid, sized by darkness (0..1). */
export function screen(f: Frame, pitch: number, degrees: number, tone: (x: number, y: number) => number, shape: 'dot' | 'square' = 'dot'): string {
  const a = (degrees * Math.PI) / 180, c = cos(a), s = sin(a), reach = hypot(f.w, f.h) / 2 + pitch, n = Math.ceil(reach / pitch);
  let d = '';
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const x = f.w / 2 + (i * c - j * s) * pitch, y = f.h / 2 + (i * s + j * c) * pitch;
    if (x < -pitch || y < -pitch || x > f.w + pitch || y > f.h + pitch) continue;
    const t = clamp(tone(x, y)), R = pitch * 0.72 * sqrt(t);
    if (R > pitch * 0.09) d += shape === 'dot' ? discPath(x, y, R) : rectPath(x - R * 0.86, y - R * 0.86, R * 1.72, R * 1.72);
  }
  return fill(d);
}

/* ── Paperwork: the sheets that each field works on. No writing. ────── */

export function paperwork(p: Proof, sheet: number, kind: Paperwork, salt: number, strength = 1): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min, dark = p.sheets[sheet]!.dark, ground = p.sheets[sheet]!.color;
  const tone = ground === c.second ? p.tint(c.second, c.ink, 0.42) : dark ? p.tint(ground, p.sheets[sheet]!.ink, 0.42) : p.tint(c.second, c.ink, 0.16);
  const on = (alpha: number) => ({ color: tone, only: sheet, alpha: alpha * strength, tooth: 0.4 }), mark = { color: c.accent, only: sheet, alpha: 0.55 * strength, tooth: 0.4 };
  const lines = (xs: number[], ys: number[]) => xs.map((x) => `M${x} 0V${h}`).join('') + ys.map((y) => `M0 ${y}H${w}`).join('');
  const every = (from: number, to: number, step: number) => { const out: number[] = []; for (let v = from; v < to; v += step) out.push(v); return out; };
  if (kind === 'ledger') {
    const q = u / 22;
    p.draw(stroke(lines([], every(q * 1.4, h, q)), 1.1 * L), on(0.8));
    p.draw(stroke(lines([0.105 * u, 0.118 * u], []), 1.4 * L), mark);
  } else if (kind === 'graph') {
    const q = u / 38;
    p.draw(stroke(lines(every(q * 0.5, w, q), every(q * 0.5, h, q)), 0.7 * L), on(0.55));
    p.draw(stroke(lines(every(q * 2.5, w, q * 5), every(q * 2.5, h, q * 5)), 1.25 * L), on(0.75));
  } else if (kind === 'manuscript') {
    const q = u / 27, left = 0.1 * u, wide = 0.42 * u, gutter = 0.055 * u, frames: number[] = [];
    for (let x = left; x < w; x += wide + gutter) frames.push(x, x + 0.011 * u, x + wide, x + wide + 0.011 * u);
    p.draw(stroke(lines(frames, []), 1.1 * L), mark);
    let rules = '', pricks = '';
    for (let x = left; x < w; x += wide + gutter) for (let y = 0.085 * h; y < h; y += q) rules += `M${x} ${y}h${wide}`;
    for (let y = 0.085 * h; y < h; y += q) pricks += discPath(left * 0.42, y, 1.7 * L);
    p.draw(stroke(rules, 1 * L), on(0.7)); p.draw(fill(pricks), on(1));
  } else if (kind === 'survey') {
    const field = new Float32Array(w * h), k = 2.1 / u;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) field[y * w + x] = hills(x * k + salt, y * k + salt * 0.7);
    p.print(contours(p, field, 0.032, (n) => (n % 5 === 0 ? 1.9 : 1) * L), on(0.75));
  } else if (kind === 'polar') {
    const x = 0.02 * w, y = 1.02 * h;
    let fine = '', bold = '';
    for (let k = 1; k * u * 0.052 < hypot(w, h); k++) { const ring = discPath(x, y, k * u * 0.052); if (k % 4) fine += ring; else bold += ring; }
    for (let a = 0; a <= 90; a += 5) { const t = (a * Math.PI) / 180; fine += `M${x + 0.1 * u * cos(t)} ${y - 0.1 * u * sin(t)}L${x + 3 * u * cos(t)} ${y - 3 * u * sin(t)}`; }
    p.draw(stroke(fine, 0.8 * L), on(0.6)); p.draw(stroke(bold, 1.4 * L), on(0.8));
  } else {
    const q = u / 24;
    let slots = '', punched = '';
    for (let j = 0; j * q * 1.7 < h; j++) for (let i = 0; i * q < w; i++) { const d = rectPath(i * q + q * 0.3, j * q * 1.7 + q * 0.4, q * 0.36, q * 0.86); if (lattice(i + salt, j) < 0.2) punched += d; else slots += d; }
    p.draw(stroke(slots, 0.9 * L), on(0.55)); p.draw(fill(punched), on(0.95));
  }
}

/** A line of measured ticks. */
export function ticks(from: Pt, to: Pt, count: number, long: number, side = 1, every = 5): string {
  const dx = to[0] - from[0], dy = to[1] - from[1], l = hypot(dx, dy), nx = (-dy / l) * side, ny = (dx / l) * side;
  let d = `M${from[0]} ${from[1]}L${to[0]} ${to[1]}`;
  for (let i = 0; i <= count; i++) { const t = i / count, x = from[0] + dx * t, y = from[1] + dy * t, k = i % every ? 0.5 : 1; d += `M${x} ${y}L${x + nx * long * k} ${y + ny * long * k}`; }
  return d;
}
