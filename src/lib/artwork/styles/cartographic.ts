import { per } from '../composition.ts';
import { engrave, extentOf, fit, silhouette } from '../relief.ts';
import { fbm, lattice, noise } from '../seed.ts';
import { clipped, dashes, discPath, fill, n, path, rectPath, starPath, stroke } from '../svg.ts';
import { blur } from '../textures.ts';
import type { Hex, Pt } from '../types.ts';
import type { Proof } from '../primitives.ts';
import { type Job, type Press, clamp, contours, ends, hills, inside, isPlain, outside, spotsOn, toneField } from './press.ts';

/** The press for maps: any subject surveyed as though it were land. */

const { PI, abs, cos, exp, floor, max, min, round, sin } = Math;

/** The frame of an old map: two rules with a scale of alternating bars between them. */
function neatline(p: Proof, color: Hex): void {
  const { f, w, h } = p, L = f.line, m = 0.03 * f.min, k = 0.013 * f.min, bar = f.min / 12;
  let bars = '';
  const nx = max(2, round((w - 2 * m) / bar)), ny = max(2, round((h - 2 * m) / bar)), bw = (w - 2 * m) / nx, bh = (h - 2 * m) / ny;
  for (let i = 0; i < nx; i += 2) bars += rectPath(m + i * bw, m, bw, k) + rectPath(m + i * bw, h - m - k, bw, k);
  for (let j = 0; j < ny; j += 2) bars += rectPath(m, m + j * bh, k, bh) + rectPath(w - m - k, m + j * bh, k, bh);
  p.draw(fill(bars) + stroke(rectPath(m, m, w - 2 * m, h - 2 * m) + rectPath(m + k, m + k, w - 2 * (m + k), h - 2 * (m + k)), 1.1 * L) + stroke(rectPath(m - 0.008 * f.min, m - 0.008 * f.min, w - 2 * m + 0.016 * f.min, h - 2 * m + 0.016 * f.min), 1.8 * L), { color, tooth: 0.2 });
}

/** The subject as an island, with a frontier drawn across it and one place where the frontier fails. */
function boundary({ p, r, subject, fills }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min, { pale, deep } = ends(p);
  const mood = r.pick([0, 0, 1]), salt = r.int(1, 900), lean = r.range(-0.35, 0.35), side = r.chance(0.5) ? 1 : -1, sea = mood ? deep : c.second, ink = mood ? pale : deep;
  p.lay(sea);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.14, 0.13, 0.72, 0.74], featured: [0.37, 0.11, 0.46, 0.78], header: [0.42, 0.11, 0.4, 0.78] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), e = extentOf(subject), s = subject(f, place), all = silhouette(p, s);
  const mx = place.x + ((e.left + e.right) / 2) * place.size, my = place.y + ((e.top + e.bottom) / 2) * place.size;
  // Graticule.
  let net = '';
  const q = u / 5.2, bend = 0.05 * u;
  for (let x = mx % q; x < w + q; x += q) { const pts: Pt[] = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push([x + ((x - mx) / u) * bend * (1 - (2 * t - 1) ** 2), t * h]); } net += path(pts); }
  for (let y = my % q; y < h + q; y += q) { const pts: Pt[] = []; for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push([t * w, y - bend * (1 - (2 * t - 1) ** 2) + bend * 0.5]); } net += path(pts); }
  const m0 = 0.043 * u, window = rectPath(m0, m0, w - 2 * m0, h - 2 * m0);
  p.draw(clipped(window, stroke(net, 0.9 * L)), { color: ink, alpha: 0.42, tooth: 0.3 });
  // Lines of water, wider apart as they leave the coast.
  const d = outside(all, w, h), water = new Uint8Array(w * h), reach: number[] = [];
  for (let k = 0, at = 0.012 * u; k < 9; k++) { reach.push(at); at += (0.0095 + 0.0032 * k) * u; }
  for (let i = 0; i < d.length; i++) { const v = d[i]!, X = i % w, Y = floor(i / w); if (v <= 0 || v > reach[8]! + 3 || X < m0 || Y < m0 || X > w - m0 || Y > h - m0) continue; for (let k = 0; k < 9; k++) { const half = (1.05 - 0.075 * k) * L, off = abs(v - reach[k]!); if (off < half + 0.5) water[i] = 255 * clamp(half - off + 0.5); } }
  p.print(water, { color: ink, tooth: 0.25, alpha: 0.85 });
  const land = p.lay(p.tint(pale, '#FFFFFF', 0.2), all, { shadow: 0.7 });
  // Two territories, and the line between them.
  const m = e.mark ? [place.x + e.mark[0] * place.size, place.y + e.mark[1] * place.size] as Pt : [mx, my - 0.05 * u] as Pt, bent = (y: number) => m[0] + lean * (y - m[1]) + 0.05 * u * (fbm(y / (0.13 * u), salt) - 0.5) * 2 + 0.018 * u * (noise(y / (0.03 * u), salt + 5) - 0.5) * 2;
  const zero = bent(m[1]) - m[0], frontier: Pt[] = [];
  for (let y = 0; y <= h; y += 3) frontier.push([bent(y) - zero, y]);
  p.print(p.shade((x, y) => clamp((x - (bent(y) - zero)) * side + 0.5) * (all[floor(y) * w + floor(x)]! / 255)), { color: mood ? c.second : p.tint(c.second, pale, 0.35), alpha: 0.75, tooth: 0.3, only: land });
  engrave(p, s, { body: false, spots: { 2: c.accent }, shadow: false, negative: false, color: deep, tooth: 0.3, alpha: 0.82, pitch: 7.2 * L, curve: (t) => max(0, t - 0.2) * 0.95, outline: 1.6 * L });
  const gap = 0.045 * u, parts = [frontier.filter((q) => q[1] < m[1] - gap), frontier.filter((q) => q[1] > m[1] + gap)];
  p.draw(parts.map((pts) => stroke(path(pts), 7 * L)).join(''), { color: pale, only: land, tooth: 0 });
  p.draw(parts.map((pts) => stroke(path(pts), 3 * L, dashes(9 * L, 5 * L, 0.5 * L, 5 * L))).join(''), { color: c.accent, only: land, tooth: 0.05 });
  p.draw(stroke(discPath(m[0], m[1], gap * 0.92), 2.4 * L) + (isPlain({ subject, fills }) ? fill(discPath(m[0], m[1], gap * 0.46)) : ''), { color: c.accent, tooth: 0.05 });
  neatline(p, ink);
}

/** Many ways across an empty chart, all ending at the same thing. */
function routes({ p, r, subject, fills }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min, { pale, deep } = ends(p);
  const mood = r.pick([0, 1, 2]), salt = r.int(1, 900), chosen = r.int(1, 5), spin = r.range(0, PI / 8), ground = [pale, c.second, deep][mood]!, ink = mood === 2 ? pale : deep;
  p.lay(ground);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.29, 0.28, 0.44, 0.44], featured: [0.46, 0.23, 0.3, 0.54], header: [0.49, 0.22, 0.26, 0.56] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), e = extentOf(subject);
  const x = place.x + ((e.left + e.right) / 2) * place.size, y = place.y + ((e.top + e.bottom) / 2) * place.size, R = per(f, { square: 0.305, featured: 0.345, header: 0.355 }) * u;
  // Rhumb lines from a ring of hidden compass roses, as on the old sea charts.
  let faint = '', firm = '';
  const nodes: Pt[] = [], far = 0.78 * u;
  for (let k = 0; k < 8; k++) nodes.push([x + far * cos(spin + (k * PI) / 4), y + far * sin(spin + (k * PI) / 4)]);
  for (const [X, Y] of [[x, y] as Pt, ...nodes]) for (let k = 0; k < 16; k++) { const a = spin + (k * PI) / 8, l = w + h; const d = `M${X} ${Y}L${X + l * cos(a)} ${Y + l * sin(a)}`; if (k % 4) faint += d; else firm += d; }
  p.draw(stroke(faint, 0.75 * L), { color: ink, alpha: 0.3, tooth: 0.3 }); p.draw(stroke(firm, 1 * L), { color: ink, alpha: 0.5, tooth: 0.3 });
  // The routes.
  let ways = '', ports = '', one = '', start: Pt = [0, 0];
  const count = per(f, { square: 11, featured: 14, header: 16 });
  for (let k = 0; k < count; k++) {
    const a = ((k + 0.5 + 0.5 * (lattice(k, salt) - 0.5)) / count) * 2 * PI + spin, edge = min(((cos(a) > 0 ? w - x : x) - 0.05 * u) / abs(cos(a)), ((sin(a) > 0 ? h - y : y) - 0.05 * u) / abs(sin(a))), long = min(edge, 1.25 * u) * (0.8 + 0.2 * lattice(k + 30, salt));
    const swing = (lattice(k + 60, salt) < 0.5 ? 1 : -1) * (0.34 + 0.3 * lattice(k + 90, salt)), from: Pt = [x + long * cos(a), y + long * sin(a)], to: Pt = [x + R * 0.9 * cos(a + swing), y + R * 0.9 * sin(a + swing)], bow = swing * 0.62, cx = (from[0] + to[0]) / 2 - (to[1] - from[1]) * bow, cy = (from[1] + to[1]) / 2 + (to[0] - from[0]) * bow;
    const d = `M${n(from[0])} ${n(from[1])}Q${n(cx)} ${n(cy)} ${n(to[0])} ${n(to[1])}`;
    if (k === chosen) { one = d; start = from; } else { ways += d; ports += discPath(from[0], from[1], 0.0125 * u); }
  }
  p.draw(stroke(ways, 2.2 * L, dashes(8 * L, 6 * L)) + fill(ports), { color: ink, tooth: 0.15 });
  const under = mood === 1 ? pale : c.second;
  p.lay(under, fill(discPath(x, y, R * 0.93)), { shadow: 0.9 });
  p.draw(stroke(discPath(x, y, R * 0.93 - 5 * L), 1.2 * L), { tooth: 0.2, alpha: 0.8 });
  engrave(p, subject(f, place), { spots: spotsOn(p, fills, under), shadow: false, tooth: 0.3, outline: 1.8 * L });
  p.draw(stroke(one, 4.6 * L), { color: c.accent, tooth: 0.05 });
  p.lay(c.accent, fill(discPath(start[0], start[1], 0.026 * u)), { shadow: 0.7 });
  p.draw(fill(starPath(start[0], start[1], 0.016 * u, 0.2)), { color: pale, tooth: 0 });
}

/** Contours: the subject is the high ground. A fault has moved half of it. */
function terrain({ p, r, subject }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min, { pale, deep } = ends(p);
  const mood = r.pick([0, 1, 2]), salt = r.range(1, 90), angle = r.range(-0.32, 0.32) + (r.chance(0.5) ? 0 : PI / 2), throwBy = r.range(0.07, 0.1) * u * (r.chance(0.5) ? 1 : -1);
  const ground = [pale, c.second, deep][mood]!, ink = mood === 2 ? pale : deep;
  p.lay(ground);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.13, 0.12, 0.74, 0.76], featured: [0.36, 0.09, 0.48, 0.82], header: [0.41, 0.08, 0.42, 0.84] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), e = extentOf(subject), s = subject(f, place), all = silhouette(p, s), tone = blur(toneField(p, s, 0.5), w, h, 0.006 * u);
  const m: Pt = e.mark ? [place.x + e.mark[0] * place.size, place.y + e.mark[1] * place.size] : [place.x + ((e.left + e.right) / 2) * place.size, place.y + ((e.top + e.bottom) / 2) * place.size];
  const rolling = (x: number, y: number) => 0.62 * (hills((x / u) * 2.6 + salt, (y / u) * 2.6) - 0.5);
  // Height: far out it rolls, at the edge of the subject it climbs steeply, and on top it follows the light.
  const din = inside(all, w, h), dout = outside(all, w, h), land = new Float32Array(w * h), open = (x: number, y: number, b: number) => 0.3 * exp(-b / (0.1 * u)) + rolling(x, y) * min(1, b / (0.09 * u));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = din[i]!; land[i] = a > 0 ? 0.34 + 0.3 * (1 - exp(-a / (0.035 * u))) + 0.5 * (0.5 - tone[i]!) * min(1, a / (0.02 * u)) : open(x, y, dout[i]!); }
  const soft = blur(land, w, h, 0.0035 * u), ca = cos(angle), sa = sin(angle), field = new Float32Array(w * h), moved = new Uint8Array(w * h), fault = (x: number, y: number) => (x - m[0]) * sa - (y - m[1]) * ca;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const slid = fault(x, y) > 0, X = round(x - (slid ? ca * throwBy : 0)), Y = round(y - (slid ? sa * throwBy : 0)), a = clamp(X, 0, w - 1), b = clamp(Y, 0, h - 1), q = b * w + a, over = abs(X - a) + abs(Y - b), i = y * w + x;
    field[i] = over ? open(X, Y, dout[q]! + over) : din[q]! > 0 ? soft[q]! : dout[q]! > 0.03 * u ? land[q]! : soft[q]!;
    moved[i] = over ? 0 : all[q]!;
  }
  // Tints by height, then the lines.
  const high = mood === 0 ? c.second : mood === 1 ? pale : c.second, higher = mood === 0 ? p.tint(c.second, pale, 0.5) : mood === 1 ? p.tint(pale, '#FFFFFF', 0.4) : pale;
  p.print(moved, { color: high, tooth: 0.2 });
  p.print(moved.map((v, i) => (v ? 255 * clamp((field[i]! - 0.66) * 60 + 0.5) : 0)), { color: higher, tooth: 0.2 });
  const step = 0.043, lines = contours(p, field, step, (n) => (n % 5 === 0 ? 2.5 : 1.25) * L);
  const near = (x: number, y: number) => abs(fault(x, y)) < 2.6 * L;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (near(x, y)) lines[y * w + x] = 0;
  const onTop = mood === 2 ? lines.map((v, i) => (moved[i]! > 127 ? v : 0)) : undefined;
  p.print(onTop ? lines.map((v, i) => v - onTop[i]!) : lines, { color: ink, tooth: 0.22, alpha: 0.9 });
  if (onTop) p.print(onTop, { color: deep, tooth: 0.2 });
  const l = w + h, line = `M${m[0] - ca * l} ${m[1] - sa * l}L${m[0] + ca * l} ${m[1] + sa * l}`;
  p.draw(stroke(line, 3.4 * L), { color: c.accent, tooth: 0.08 });
  let teeth = '';
  const pitch = 0.058 * u, way = Math.sign(throwBy);
  for (let k = -40; k <= 40; k++) { const X = m[0] + ca * k * pitch, Y = m[1] + sa * k * pitch, t = 0.011 * u; teeth += path([[X - ca * t, Y - sa * t], [X + ca * t, Y + sa * t], [X + sa * t * 1.5 * way, Y - ca * t * 1.5 * way]], true); }
  p.draw(fill(teeth), { color: c.accent, tooth: 0.08 });
}

export const MAP_LAYOUTS = ['boundary', 'routes', 'terrain'] as const;
export const map: Press = (job) => ({ boundary, routes, terrain })[job.layout as (typeof MAP_LAYOUTS)[number]](job);
