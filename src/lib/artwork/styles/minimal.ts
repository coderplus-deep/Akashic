import type { Proof } from '../primitives.ts';
import { per } from '../composition.ts';
import { headPath, templeCoin } from '../motifs/figures.ts';
import { cameo, engrave, extentOf, fit, hypot, silhouette } from '../relief.ts';
import { type Rand, lattice } from '../seed.ts';
import { at, clipped, discPath, fill, group, rectPath, stroke } from '../svg.ts';
import { type Job, type Press, ends, flat, isPlain, spotsOn } from './press.ts';

/** One head printed twice, a little apart. Both lack the same circle; only the second recalls part of it. */
export function offsetProfiles(p: Proof, r: Rand): void {
  const { f, w, h, palette: c } = p, L = f.line;
  p.lay(c.paper);
  const size = per(f, { square: 0.44, featured: 0.5, header: 0.53, portrait: 0.46 }) * f.min, x = per(f, { square: 0.44, featured: 0.53, header: 0.55 }) * w, y = per(f, { square: 0.53, featured: 0.55, header: 0.57, portrait: 0.55 }) * h;
  const slip = per(f, { square: 0.15, featured: 0.3, header: 0.38 }) * f.min, drop = 0.018 * f.min;
  const foot = (h - y) / size + 0.1, head = headPath(foot);
  const hole = { x: x + slip * 0.42 - size * 0.05, y: y - size * 0.4, r: size * 0.26 };
  const page = rectPath(-9, -9, w + 18, h + 18), cut = `${page}${discPath(hole.x, hole.y, hole.r)}`;

  // Earlier impressions, fading as they go back.
  const echoes = per(f, { square: 0, featured: 2, header: 4, social: 1 });
  for (let k = echoes; k > 0; k--) p.draw(group(fill(head), at(x - slip * (1 + k * 0.92), y, size)), { color: c.second, alpha: 0.5 * 0.55 ** (k - 1), tooth: 0.5 });
  // First impression: a cut sheet.
  p.lay(c.second, clipped(cut, group(fill(head), at(x - slip * 0.5, y, size)), 'evenodd'), { shadow: 1.1 });
  // Second: engraved, and out of register.
  const place = { x: x + slip * 0.5, y: y + drop, size };
  const s = cameo({ d: head, extent: [1.05, Math.max(1.05, foot + 0.1)], round: 0.42, swell: 0.8, dark: 0.16 })(f, place, 2);
  engrave(p, s, { body: false, color: c.ink, pitch: 6.6 * L, outline: 2.4 * L, tooth: 0.35, negative: false, keep: (X, Y) => hypot(X - hole.x, Y - hole.y) > hole.r });
  p.draw(clipped(cut, group(stroke(head, (2.4 * L) / size), at(place.x, place.y, size)), 'evenodd'), { color: c.ink, tooth: 0.2 });
  // What only the second remembers.
  const shift = hole.r * 0.62, turn = r.range(-0.5, 0.1);
  p.draw(clipped(`${page}${discPath(hole.x - shift * Math.cos(turn), hole.y - shift * Math.sin(turn), hole.r * 0.98)}`, fill(discPath(hole.x, hole.y, hole.r - 0.5)), 'evenodd'), { color: c.accent, tooth: 0.18 });
}

/** A struck coin whose shadow falls as pixels. */
export function coinShadow(p: Proof, r: Rand): void {
  const { f, w, h, palette: c } = p, L = f.line;
  p.lay(c.paper);
  const size = per(f, { square: 0.25, featured: 0.3, header: 0.33, portrait: 0.27 }) * f.min, x = per(f, { square: 0.33, featured: 0.27, header: 0.24 }) * w, y = per(f, { square: 0.33, featured: 0.4, header: 0.42 }) * h;
  const q = size / per(f, { square: 5, featured: 5.5, header: 5.5 }), salt = r.int(1, 999), reach = per(f, { square: 2.55, featured: 3.7, header: 4.9 }) * size, fall = per(f, { square: 0.72, featured: 0.3, header: 0.2 });
  let cells = '', gone = '', one = '';
  const cos = Math.cos(fall), sin = Math.sin(fall);
  let best = 1e9;
  for (let j = -2; j * q < h + q; j++) for (let i = -2; i * q < w + q; i++) {
    const X = (i + 0.5) * q + (x % q), Y = (j + 0.5) * q + (y % q), u = ((X - x) * cos + (Y - y) * sin) / size, v = (-(X - x) * sin + (Y - y) * cos) / size;
    const t = u / (reach / size), wide = 0.98, inside = u < 0 ? hypot(u, v) < 0.86 : u < reach / size ? Math.abs(v) < wide : hypot(u - reach / size, v) < wide;
    if (!inside) continue;
    const solid = Math.max(0, 1 - Math.max(0, t) * 0.72 - Math.max(0, Math.abs(v) - 0.72) * 0.9), roll = lattice(i + salt, j + 77);
    const scale = Math.min(1, Math.max(0.14, solid * 1.12 - (roll - 0.5) * 0.5)) * 0.92;
    if (roll > solid + 0.34) continue;
    const mark = Math.abs(t - 0.74) + Math.abs(v + 0.1);
    if (mark < best) { best = mark; one = rectPath(X - q * 0.46, Y - q * 0.46, q * 0.92, q * 0.92); gone = rectPath(X - (q * scale) / 2, Y - (q * scale) / 2, q * scale, q * scale); }
    cells += rectPath(X - (q * scale) / 2, Y - (q * scale) / 2, q * scale, q * scale);
  }
  p.draw(fill(cells.replace(gone, '')), { color: c.ink, tooth: 0.2 });
  p.draw(fill(one), { color: c.accent, tooth: 0.15 });
  p.lay(c.second, fill(discPath(x, y, size * 0.995)), { shadow: 1.6 });
  engrave(p, templeCoin()(f, { x: x, y: y, size }, 2), { body: false, pitch: 5.2 * L, outline: 2.2 * L, tooth: 0.35 });
}

/* ── The press: any subject, with almost nothing ────────────────────── */

const { floor, max, min } = Math;

/** A small thing and a long shadow. The shadow breaks where the ground does, or belongs to something else. */
function shadow({ p, r, subject, guest, fills }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min, { pale, deep } = ends(p);
  const night = r.chance(0.25), swap = r.chance(0.5), long = r.range(0.92, 1.12), drop = r.range(0.66, 0.78), step = r.range(0.3, 0.42);
  const ground = night ? c.second : pale, far = night ? pale : c.second;
  p.lay(swap ? far : ground);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.08, 0.08, 0.5, 0.48], featured: [0.14, 0.09, 0.34, 0.54], header: [0.17, 0.08, 0.29, 0.56] }), place = fit(subject, bx * w, by * h, ba * w, bb * h, [0.5, 1]), e = extentOf(subject);
  const foot = place.y + e.bottom * place.size, mid = place.x + ((e.left + e.right) / 2) * place.size, tall = (e.bottom - e.top) * place.size, wide = (e.right - e.left) * place.size;
  // The shadow is a flat picture laid along the ground.
  const cast = guest ?? subject, ce = extentOf(cast), size = min((wide * (guest ? 1.15 : 1)) / (ce.right - ce.left), (tall * 1.1) / (ce.bottom - ce.top));
  const box = Math.ceil(max(wide * 1.3, tall * 1.3, 24)), plate = { ...f, w: box * 2, h: box * 2 }, at0 = { x: box - ((ce.left + ce.right) / 2) * size, y: box * 1.7 - ce.bottom * size, size }, s0 = cast(plate, at0, 2), W0 = Math.round(s0.w * s0.ss);
  const has = (x: number, y: number) => { const X = floor((x - s0.x) * s0.ss), Y = floor((y - s0.y) * s0.ss); return X >= 0 && Y >= 0 && X < W0 && Y < s0.h * s0.ss && s0.id[Y * W0 + X]! > 0 ? 1 : 0; };
  const kx = long * per(f, { square: 1, featured: 1.5, header: 1.9 }), ky = drop * per(f, { square: 1, featured: 0.82, header: 0.78 });
  const edge = foot + ky * tall * step, slip = 0.07 * u, cross = 0.05 * u;
  p.lay(swap ? ground : far, fill(rectPath(-30, edge, w + 60, h)), { shadow: 1 });
  const dark = p.shade((x, y) => {
    if (y < foot - 0.02 * u) return 0;
    let sum = 0;
    for (const [i, j] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]] as const) { const past = y + j > edge, t = (y + j - foot) / ky, X = x + i - mid - t * kx - (past ? slip : 0); if (t >= 0) sum += has(box + X, box * 1.7 - t); }
    return sum / 4;
  });
  p.print(dark, { color: deep, tooth: 0.25 });
  // Where it crosses, it takes colour.
  p.print(dark.map((v, i) => (i >= floor(edge) * w && i < floor(edge + cross) * w ? v : 0)), { color: c.accent, tooth: 0.15 });
  engrave(p, subject(f, place), { spots: spotsOn(p, fills, swap ? far : ground), shadow: false, tooth: 0.3, outline: 2 * L });
}

/** The shape is a hole. What came out of it lies to one side. */
function cutout({ p, r, subject, fills }: Job): void {
  const { f, w, h, palette: c } = p, u = f.min, L = f.line, { pale, deep } = ends(p);
  const mood = r.pick([0, 1, 2]), way = r.chance(0.5) ? 1 : -1, dy = r.range(-0.05, 0.05) * u;
  const top = [c.second, deep, pale][mood]!, under = isPlain({ subject, fills }) ? c.accent : [deep, c.second, c.accent][mood]!;
  const wide = per(f, { square: 0.62, featured: 0.42, header: 0.36 }), [bx, by, bb] = per<[number, number, number]>(f, { square: [0.19, 0.11, 0.78], featured: [0.36, 0.08, 0.84], header: [0.41, 0.07, 0.86] }), place = fit(subject, bx * w, by * h, wide * w, bb * h), step = per(f, { square: 0.17, featured: 0.24, header: 0.27 }) * u * way;
  const hole = silhouette(p, subject(f, { ...place, x: place.x - step * 0.5, y: place.y - dy * 0.5 }));
  p.lay(under);
  p.lay(top, hole.map((v) => 255 - v), { shadow: 2.2 });
  const s = subject(f, { ...place, x: place.x + step * 0.5, y: place.y + dy * 0.5 });
  p.lay(p.tint(pale, '#FFFFFF', 0.35), silhouette(p, s), { shadow: 1.7 });
  engrave(p, s, { body: false, spots: spotsOn(p, fills, pale), shadow: false, tooth: 0.3, pitch: 6.4 * L, outline: 1.9 * L });
}

/** A disc has come across. Where the two meet, ink and paper change places. */
function eclipse({ p, r, subject }: Job): void {
  const { f, w, h, palette: c } = p, u = f.min, { pale, deep } = ends(p);
  const mood = r.pick([0, 1, 2]), turn = r.range(0, Math.PI * 2), hot = r.chance(0.55);
  const ground = [pale, c.second, deep][mood]!, ink = mood === 2 ? pale : deep, disc = mood === 1 || hot ? c.accent : c.second;
  p.lay(ground);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.12, 0.1, 0.76, 0.8], featured: [0.36, 0.08, 0.48, 0.84], header: [0.41, 0.07, 0.42, 0.86] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), e = extentOf(subject), s = subject(f, place), all = silhouette(p, s);
  const mx = place.x + ((e.left + e.right) / 2) * place.size, my = place.y + ((e.top + e.bottom) / 2) * place.size, R = 0.285 * u;
  // The disc starts partly behind the subject, and moves out until a fifth of it is in the open.
  let off = 0.17 * u, x0 = 0, y0 = 0;
  for (let k = 0; k < 12; k++, off += 0.02 * u) {
    x0 = mx + Math.cos(turn) * off * 1.25; y0 = my + Math.sin(turn) * off * 0.8;
    let open = 0, count = 0;
    for (let y = -R; y <= R; y += 5) for (let x = -R; x <= R; x += 5) if (hypot(x, y) < R) { const X = floor(x0 + x), Y = floor(y0 + y); count++; if (X >= 0 && Y >= 0 && X < w && Y < h && all[Y * w + X]! < 128) open++; }
    if (open / count > 0.2) break;
  }
  const round = p.shade((x, y) => max(0, min(1, R - hypot(x - x0, y - y0) + 0.5)));
  p.print(round, { color: disc, tooth: 0.2 });
  p.print(all, { color: ink, tooth: 0.18 });
  const both = all.map((v, i) => (v * round[i]!) / 255);
  p.print(both, { color: mood === 2 ? deep : pale, tooth: 0.12 });
  // The covered part keeps its drawing; everything else is a flat shape.
  engrave(p, s, { body: false, negative: false, shadow: false, color: ink === pale ? pale : deep, tooth: 0.25, outline: 1.8 * f.line, keep: (x, y) => hypot(x - x0, y - y0) < R - 1 });
  // A quiet disc gets a corona.
  if (disc !== c.accent) p.draw(stroke(discPath(x0, y0, R + 0.026 * u), 2.6 * f.line), { color: c.accent, tooth: 0.05 });
}

/** Many of the same, and one that is not in line. */
function lone({ p, r, subject }: Job): void {
  const { f, w, h, palette: c } = p, { pale, deep } = ends(p);
  const mood = r.pick([0, 1, 2]), a = r.range(0, 1), b = r.range(0, 1), dx = r.range(0.16, 0.26) * (r.chance(0.5) ? 1 : -1), dy = r.range(0.16, 0.24) * (r.chance(0.5) ? 1 : -1);
  const ground = [pale, c.second, deep][mood]!;
  p.lay(ground);
  const cols = per(f, { square: 4, featured: 7, header: 9, portrait: 4, social: 7 }), rows = per(f, { square: 4, featured: 4, header: 4, portrait: 5 }), q = min((w * 0.9) / cols, (h * 0.9) / rows), ox = (w - cols * q) / 2, oy = (h - rows * q) / 2;
  const I = floor(per(f, { square: 1, featured: 3, header: 4 }) + a * per(f, { square: 2, featured: 3, header: 4 })), J = 1 + floor(b * (rows - 2)), m = 0.12;
  const one = subject(f, fit(subject, q * m, q * m, q * (1 - 2 * m), q * (1 - 2 * m))), t = silhouette(p, one), crowd = new Uint8Array(w * h), side = Math.ceil(q);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (hypot(i - I, j - J) < 0.5) continue;
    const X = Math.round(ox + i * q), Y = Math.round(oy + j * q);
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) { const v = t[y * w + x]!; if (v && Y + y < h && X + x < w) crowd[(Y + y) * w + X + x] = v; }
  }
  p.print(crowd, { color: mood === 2 ? c.second : mood === 1 ? p.tint(c.second, deep, 0.62) : p.tint(c.second, deep, 0.1), tooth: 0.3 });
  const grow = 1.5, x = ox + (I + 0.5 + dx) * q, y = oy + (J + 0.5 + dy) * q, S = q * grow, s = subject(f, fit(subject, x - S / 2, y - S / 2, S, S));
  p.print(silhouette(p, s), { color: c.accent, tooth: 0.12 });
  flat(p, s, { dark: deep }, { tooth: 0.15, low: 0.4, high: 0.62 });
}

export const BARE_LAYOUTS = ['shadow', 'cutout', 'eclipse', 'lone'] as const;
export const bare: Press = (job) => ({ shadow, cutout, eclipse, lone })[job.layout as (typeof BARE_LAYOUTS)[number]](job);
