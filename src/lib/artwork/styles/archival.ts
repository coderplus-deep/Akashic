import type { Proof } from '../primitives.ts';
import { per } from '../composition.ts';
import { engrave, extentOf, fit, silhouette } from '../relief.ts';
import type { Rand } from '../seed.ts';
import { arcPath, discPath, fill, path, raster, rectPath, starPath, stroke } from '../svg.ts';
import type { Pt } from '../types.ts';
import { type Job, type Press, grown, isPlain, mix, paperwork, spotsOn, tear } from './press.ts';

const TAU = Math.PI * 2;

/** Rosette of woven bands, the kind lathes engrave on banknotes. */
export function guilloche(x: number, y: number, r: number, petals: number, width: number): string {
  const bands: [middle: number, swing: number, waves: number][] = [[0.9, 0.1, 1], [0.68, 0.13, 1], [0.45, 0.11, 0.5], [0.25, 0.08, 0.5]];
  let out = '';
  for (const [middle, swing, waves] of bands) for (let s = 0; s < 8; s++) {
    const pts: Pt[] = [];
    for (let i = 0; i < 900; i++) {
      const t = (i / 900) * TAU, a = r * (middle + swing * Math.cos(petals * waves * t + (s * TAU) / 8) * (1 + 0.16 * Math.cos(petals * waves * 2 * t)));
      pts.push([x + a * Math.cos(t), y + a * Math.sin(t)]);
    }
    out += stroke(path(pts, true), width);
  }
  return out;
}

/** Ledger paper whose edge comes apart into pixels. A compounding curve crosses the seam at one point. */
export function ledgerToPixels(p: Proof, r: Rand): void {
  const { f, w, h, palette: c } = p, L = f.line;
  const q = per(f, { square: 1 / 23.6, featured: 1 / 21.6, header: 1 / 19.7 }) * f.min; // one ledger row, and one pixel
  const seam = Math.round((per(f, { square: 0.5, featured: 0.63, header: 0.61 }) * w) / q) * q;
  const at = per(f, { square: 0.36, featured: 0.4, header: 0.36 }) * h, end = per(f, { square: 0.86, featured: 0.86, header: 0.9 }) * h;
  const doubling = (w - seam) / Math.log2(end / at), curve = (x: number) => at * 2 ** ((x - seam) / doubling);
  const rows = Math.ceil(h / q) + 1, base = h + 0.35 * q; // rows and columns run off the page

  // The screen: a field of cells.
  p.lay(c.second);
  let grid = '';
  for (let x = seam % q; x < w; x += q) for (let y = base; y > 0; y -= q) grid += rectPath(x - 0.8 * L, y - 0.8 * L, 1.6 * L, 1.6 * L);
  p.draw(fill(grid), { color: c.ink, alpha: 0.5 });
  const gap = q * 0.055;
  let cells = '';
  for (let x = seam - 4 * q; x < w; x += q) {
    const top = Math.round(curve(x + q / 2) / q);
    for (let j = 0; j < Math.min(rows + 1, top); j++) {
      if (x > seam + 2 * q && j >= top - 2 && r.chance(j === top - 1 ? 0.3 : 0.08)) continue;
      cells += rectPath(x + gap, base - (j + 1) * q + gap, q - 2 * gap, q - 2 * gap);
    }
    if (r.chance(0.5)) cells += rectPath(x + gap, base - (top + r.int(1, 2)) * q + gap, q - 2 * gap, q - 2 * gap);
  }
  p.draw(fill(cells), { color: c.ink, tooth: 0.16 });

  // The ledger: a sheet whose right edge breaks into square pieces.
  let sheet = '';
  for (let j = 0; j < rows; j++) {
    const y = base - (j + 1) * q, reach = seam + (Math.floor(r.bell() * 1.7) - 0) * q;
    sheet += rectPath(-9, y - 0.3, reach + 9, q + 0.6);
    for (let k = 1; k < 9; k++) if (r.chance(0.62 * Math.exp(-k / 2.6))) sheet += rectPath(reach + k * q + gap, y + gap, q - 2 * gap, q - 2 * gap);
  }
  const ledger = p.lay(c.paper, fill(sheet), { laid: true });
  let rules = '', margin = '';
  for (let j = 0; j <= rows; j++) rules += stroke(`M0 ${base - j * q}H${w}`, (j === rows - 3 ? 2 : 1) * L);
  for (const x of [0.11 * f.min, 0.11 * f.min + 0.3 * q]) margin += stroke(`M${x} 0V${h}`, 1.4 * L);
  p.draw(rules, { color: c.second, only: ledger, alpha: 0.9 });
  p.draw(margin, { color: c.accent, only: ledger, alpha: 0.5 });
  const gx = per(f, { square: 0.12, featured: 0.2, header: 0.21 }) * w, gy = per(f, { square: 0.1, featured: 0.06, header: 0.06 }) * h;
  p.draw(guilloche(gx, gy, per(f, { square: 0.36, featured: 0.46, header: 0.5 }) * f.min, 36, 0.8 * L), { color: p.tint(c.second, c.ink, 0.35), only: ledger, alpha: 0.7 });

  // Interest building up: every line grows at the same rate, and meets the pixel rows evenly.
  const line: Pt[] = [];
  for (let x = -6; x <= w + 6; x += 6) line.push([x, base - curve(x)]);
  const count = Math.round((at / q) * 5), shares: string[] = [];
  for (let k = 0; k <= count; k++) {
    const share = k / count, weight = (x: number) => (0.5 + 1.15 * Math.max(0, x / seam) ** 1.3) * L * (0.8 + 0.5 * (1 - share));
    const upper: Pt[] = [], lower: Pt[] = [];
    for (let x = -6; x <= seam + 10 * q; x += 10) {
      const y = base - curve(x) * share, t = weight(x);
      upper.push([x, y - t]); lower.push([x, y + t]);
    }
    shares.push(path([...upper, ...lower.reverse()], true));
  }
  p.draw(fill(shares.join('')), { color: c.ink, only: ledger, tooth: 0.35 });
  p.draw(stroke(path(line), 3.4 * L), { color: c.ink, tooth: 0.2 });

  // The crossing.
  const px = seam, py = base - at, big = 0.023 * f.min;
  p.draw(fill(discPath(px, py, big * 1.75)), { color: c.paper, tooth: 0 });
  p.draw(fill(discPath(px, py, big)), { color: c.accent, tooth: 0.25 });
  p.draw(stroke(arcPath(px, py, big * 1.75, 0, TAU), 1.8 * L), { color: c.accent, tooth: 0.2 });
}

/* ── The press: any subject, on layers of paper ─────────────────────── */

/** How far right a subject comes between two heights. */
function reach(mask: Uint8Array, w: number, from: number, to: number): number {
  let most = 0;
  for (let y = Math.max(0, Math.floor(from)); y < Math.min(mask.length / w, to); y++) for (let x = w - 1; x > most; x--) if (mask[y * w + x]! > 127) most = x;
  return most;
}

/** A torn page of working paper. The subject carries on across the tear, in the other ink. */
function torn({ p, r, subject, fills, paperwork: kind }: Job): void {
  const { f, w, h, palette: c } = p, u = f.min;
  const night = r.chance(0.6), lean = r.range(-0.09, 0.09), salt = r.int(1, 900), slip = r.range(0.14, 0.3), low = r.chance(0.5);
  p.lay(night ? c.ink : c.second);
  const at = per(f, { square: 0.55, featured: 0.64, header: 0.65 }) * w, edge = tear(salt, [at - lean * h * 0.6, -30], [at + lean * h * 0.6, h + 30], 0.017 * u);
  const page = (by: number) => fill(path([[-30, -30], ...edge.map(([x, y], i): Pt => [x + by * (0.65 + 0.7 * Math.abs(Math.sin(i * 0.05 + salt))), y]), [-30, h + 30]], true));
  const wide = per(f, { square: 0.8, featured: 0.62, header: 0.56 }) * w, tall = per(f, { square: 0.8, featured: 0.84, header: 0.86 }) * h, x = per(f, { square: 0.115, featured: 0.33, header: 0.37 }) * w;
  const place = fit(subject, x, (h - tall) / 2, wide, tall), s = subject(f, place), mask = silhouette(p, s);
  // A slip of coloured paper tucked behind, at the same height on the subject in every format and always long enough to show.
  const { top, bottom } = extentOf(subject), y = place.y + mix(top, bottom, low ? 1 - slip : slip) * place.size, end = Math.max(at + per(f, { square: 0.24, featured: 0.3, header: 0.32 }) * u, reach(mask, w, y - 0.032 * u, y + 0.032 * u) + 0.1 * u);
  const strip = raster(fill(rectPath(at - 0.1 * u, y - 0.032 * u, end - at + 0.1 * u, 0.064 * u)), w, h);
  p.lay(c.accent, strip.map((v, i) => (mask[i] === 255 ? 0 : v)), { shadow: 0.8 });
  p.lay(p.tint(c.paper, night ? '#FFFFFF' : c.ink, night ? 0.45 : 0.06), page(0.016 * u), { shadow: 1.4 });
  const sheet = p.lay(c.paper, page(0), { shadow: 0, laid: true });
  paperwork(p, sheet, kind, salt);
  engrave(p, s, { spots: spotsOn(p, fills, night ? c.paper : c.second), shadow: false, tooth: 0.35 });
}

/** A plate set into the page. The subject is too big for it, and changes ink where it leaves. */
function inset({ p, r, subject, fills, paperwork: kind }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min;
  const night = r.chance(0.72), salt = r.int(1, 900), drop = r.range(-0.02, 0.02), corner = r.int(0, 1);
  const page = p.lay(c.paper, undefined, { laid: true });
  paperwork(p, page, kind, salt, 0.75);
  const [x, y, a, b] = per<[number, number, number, number]>(f, { square: [0.1, 0.1, 0.62, 0.68], featured: [0.41, 0.09, 0.335, 0.7], header: [0.44, 0.08, 0.28, 0.74], portrait: [0.1, 0.09, 0.64, 0.66] }), X = x * w, Y = (y + drop) * h, A = a * w, B = b * h;
  const color = night ? c.ink : c.second, plate = p.lay(color, fill(rectPath(X, Y, A, B)), { shadow: 1 }), gap = 0.017 * u;
  p.draw(stroke(rectPath(X + gap, Y + gap, A - 2 * gap, B - 2 * gap) + rectPath(X + gap * 1.5, Y + gap * 1.5, A - 3 * gap, B - 3 * gap), 1 * L), { only: plate, alpha: 0.8 });
  const sx = corner ? X : X + A, sy = Y + (corner ? B : 0), R = 0.062 * u;
  p.lay(c.accent, fill(discPath(sx, sy, R)), { shadow: 0.7 });
  p.draw(fill(starPath(sx, sy, R * 0.52, 0.18)), { color: c.paper, tooth: 0.1 });
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.2, 0.2, 0.74, 0.73], featured: [0.485, 0.17, 0.4, 0.77], header: [0.51, 0.16, 0.36, 0.78], portrait: [0.2, 0.2, 0.74, 0.7] });
  engrave(p, subject(f, fit(subject, bx * w, by * h, ba * w, bb * h, [0.5, 1])), { spots: spotsOn(p, fills, night ? c.paper : c.second), shadow: false, tooth: 0.35 });
}

/** Cut-outs with a scissor margin, laid over blocks of colour. A second theme gets a smaller cut-out. */
function overlay({ p, r, subject, guest, fills, paperwork: kind }: Job): void {
  const { f, w, h, palette: c } = p, u = f.min;
  const salt = r.int(1, 900), arch = r.chance(0.5), low = r.range(0.6, 0.72), night = r.chance(0.4);
  const base = p.lay(night ? c.ink : c.second);
  const cx = per(f, { square: 0.47, featured: 0.6, header: 0.62 }) * w, R = per(f, { square: 0.375, featured: 0.4, header: 0.42 }) * u, cy = per(f, { square: 0.46, featured: 0.5, header: 0.52 }) * h;
  const strip = p.lay(p.tint(c.paper, c.second, night ? 0.35 : 0.12), fill(rectPath(-20, low * h, w + 40, h)), { shadow: 0.9, laid: true });
  paperwork(p, strip, kind, salt, 0.85);
  p.lay(c.paper, fill(arch ? `M${cx - R} ${cy + R * 1.05}V${cy}A${R} ${R} 0 0 1 ${cx + R} ${cy}V${cy + R * 1.05}Z` : discPath(cx, cy, R)), { shadow: 0.9 });
  p.lay(c.accent, fill(rectPath(per(f, { square: 0, featured: 0.18, header: 0.24 }) * w - 20, (low - 0.028) * h, per(f, { square: 0.3, featured: 0.26, header: 0.22 }) * w + 20, 0.056 * h)), { shadow: 0.7 });
  const cut = (what: Job['subject'], x: number, y: number, a: number, b: number, hold: Pt) => {
    const s = what(f, fit(what, x * w, y * h, a * w, b * h, hold)), body = grown(silhouette(p, s), w, h, 0.0095 * u);
    p.lay(p.tint(c.paper, '#FFFFFF', 0.5), body, { shadow: 1.5, grain: 0.6 });
    engrave(p, s, { spots: spotsOn(p, fills, c.paper), shadow: false, body: false, tooth: 0.3 });
  };
  if (guest) cut(guest, ...per<[number, number, number, number, Pt]>(f, { square: [0.05, 0.42, 0.36, 0.46, [0, 1]], featured: [0.14, 0.32, 0.26, 0.54, [0.4, 1]], header: [0.17, 0.3, 0.22, 0.58, [0.4, 1]] }));
  cut(subject, ...per<[number, number, number, number, Pt]>(f, guest ? { square: [0.3, 0.1, 0.64, 0.79, [0.7, 1]], featured: [0.42, 0.1, 0.42, 0.8, [0.6, 1]], header: [0.46, 0.09, 0.36, 0.83, [0.5, 1]] } : { square: [0.12, 0.09, 0.76, 0.8, [0.5, 1]], featured: [0.36, 0.09, 0.48, 0.82, [0.5, 1]], header: [0.42, 0.08, 0.4, 0.85, [0.5, 1]] }));
  void base;
}

/** One print cut across and put back a little out of place. */
function diagonal({ p, r, subject, fills, paperwork: kind }: Job): void {
  const { f, w, h, palette: c } = p, u = f.min;
  const steep = r.range(0.95, 1.2) * (r.chance(0.5) ? 1 : -1), night = r.chance(0.62), salt = r.int(1, 900), far = r.range(0.085, 0.12) * u, up = r.chance(0.5) ? 1 : -1;
  const x = per(f, { square: 0.5, featured: 0.6, header: 0.62 }) * w, y = h / 2, dx = Math.cos(steep), dy = Math.sin(steep), side = (X: number, Y: number) => (X - x) * dy - (Y - y) * dx;
  const page = p.lay(c.paper, undefined, { laid: true });
  paperwork(p, page, kind, salt, 0.8);
  const long = w + h, half = (by: number) => fill(path([[x - dx * long + by, y - dy * long], [x + dx * long + by, y + dy * long], [x + dx * long + Math.sign(dy) * long, y + dy * long], [x - dx * long + Math.sign(dy) * long, y - dy * long]], true));
  // The cut shows the paper's white edge, or a sliver of colour where the subject has none of its own.
  const plain = isPlain({ subject, fills });
  p.lay(plain ? c.accent : p.tint(c.paper, '#FFFFFF', 0.55), half(-(plain ? 0.014 : 0.006) * u * Math.sign(dy)), { shadow: 1.5 });
  p.lay(night ? c.ink : c.second, half(0), { shadow: 0 });
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.12, 0.14, 0.76, 0.72], featured: [0.36, 0.12, 0.48, 0.76], header: [0.41, 0.11, 0.42, 0.78] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), spots = spotsOn(p, fills, night ? c.paper : c.second), way = Math.sign(dy);
  engrave(p, subject(f, { ...place, x: place.x - (dx * far * up) / 2, y: place.y - (dy * far * up) / 2 }), { spots, shadow: false, tooth: 0.35, keep: (X, Y) => side(X, Y) * way < 0 });
  engrave(p, subject(f, { ...place, x: place.x + (dx * far * up) / 2, y: place.y + (dy * far * up) / 2 }), { spots, shadow: false, tooth: 0.35, keep: (X, Y) => side(X, Y) * way >= 0 });
}

export const COLLAGE_LAYOUTS = ['torn', 'inset', 'overlay', 'diagonal'] as const;
export const collage: Press = (job) => ({ torn, inset, overlay, diagonal })[job.layout as (typeof COLLAGE_LAYOUTS)[number]](job);
