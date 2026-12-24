import type { Proof } from '../primitives.ts';
import { per } from '../composition.ts';
import { EYE_OPENING, eyeTone } from '../motifs/figures.ts';
import type { Rand } from '../seed.ts';
import { fbm, lattice } from '../seed.ts';
import { extentOf, fit, hypot, silhouette } from '../relief.ts';
import { at, clipped, discPath, fill, group, rectPath } from '../svg.ts';
import { type Job, type Press, averager, clamp, ease, ends, isPlain, lens, poster, screen, toneField } from './press.ts';

/** Scattered dots fall into step and become an eye. One square mark is where the machine says "there". */
export function noiseToForm(p: Proof, r: Rand): void {
  // Always dark on light: an eye in negative is hard to read.
  const { f, w, h, palette: c } = p, { pale, deep } = ends(p);
  p.lay(pale);
  const size = per(f, { square: 0.44, featured: 0.62, header: 0.7, portrait: 0.45 }) * f.min;
  const ex = per(f, { square: 0.58, featured: 0.64, header: 0.67, portrait: 0.56 }) * w, ey = per(f, { square: 0.52, featured: 0.52, header: 0.54 }) * h;
  const unit = (f.min * 1) / 16, salt = r.int(1, 999), far = hypot(w, h) * 0.52;
  const ox = ex % unit, oy = ey % unit;
  // Flat second ink: the iris, and a broad field for the settled side.
  const iris = 0.44 * size, ix = ex + 0.02 * size, iy = ey - 0.02 * size;
  p.draw(group(clipped(EYE_OPENING, group(fill(discPath(ix - ex, iy - ey, iris)), `transform="scale(${1 / size})"`)), at(ex + 0.011 * f.min, ey + 0.006 * f.min, size)), { color: c.second, tooth: 0.3 });
  let dots = '';
  const visit = (x: number, y: number, s: number) => {
    const cx = x + s / 2, cy = y + s / 2, u = (cx - ex) / size, v = (cy - ey) / size;
    const away = Math.max(0, hypot(u * 0.62, v * 0.9) - 0.42) * 1.15 + (fbm(cx / (f.min * 0.24) + salt, cy / (f.min * 0.24)) - 0.5) * 0.55 * Math.min(1, hypot(u, v));
    const want = away > 0.62 ? 0 : away > 0.36 ? 1 : away > 0.13 ? 2 : 3;
    const level = Math.round(Math.log2(unit / s));
    if (level < want) { const q = s / 2; visit(x, y, q); visit(x + q, y, q); visit(x, y + q, q); visit(x + q, y + q, q); return; }
    const tone = eyeTone(u, v), chaos = Math.max(0, Math.min(1, (hypot(cx - ex, cy - ey) - size * 0.95) / (far - size * 0.7)));
    const random = lattice(Math.round(cx * 7) + salt, Math.round(cy * 7)), t = tone * (1 - chaos) + (random ** 2.1) * 0.85 * chaos;
    const radius = s * 0.56 * Math.sqrt(Math.max(0, t));
    if (radius < s * 0.07) return;
    const jitter = s * 0.42 * chaos;
    dots += discPath(cx + (lattice(Math.round(cx * 3), salt + Math.round(cy)) - 0.5) * jitter, cy + (lattice(salt + Math.round(cy * 3), Math.round(cx)) - 0.5) * jitter, radius);
  };
  for (let y = oy - unit; y < h; y += unit) for (let x = ox - unit; x < w; x += unit) visit(x, y, unit);
  p.draw(fill(dots), { color: deep, tooth: 0.25 });
  const q = unit * 1.0, mx = ex + unit * Math.round((iris * 0.32) / unit), my = ey - unit * Math.round((iris * 0.55) / unit);
  p.draw(fill(rectPath(mx, my, q, q)), { color: c.accent, tooth: 0.12 });
}

/* ── The press: any subject, in dots ────────────────────────────────── */

const { max, sqrt } = Math;

/** Coarse on one side of the page, fine on the other: the picture comes into focus as the eye crosses it. */
function resolve({ p, r, subject, fills }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min, { pale, deep } = ends(p);
  const night = r.chance(0.34), salt = r.int(1, 900), lean = r.range(-0.35, 0.35), low = r.chance(0.5) ? 1 : -1;
  const ground = night ? deep : r.chance(0.72) ? pale : c.second, ink = ground === deep ? pale : deep;
  p.lay(ground);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.09, 0.09, 0.84, 0.82], featured: [0.33, 0.07, 0.56, 0.86], header: [0.38, 0.06, 0.5, 0.88] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), s = subject(f, place), t = poster(p, s), e = extentOf(subject);
  // Flat ink under the dots, so the shape holds even where they are coarse.
  const flatInk = ground === c.second ? p.tint(c.second, pale, 0.5) : c.second, body = fills[0] === 'accent' ? c.accent : flatInk;
  p.print(t.all, { color: body, alpha: night ? 0.5 : 0.72, tooth: 0.3, shift: [3 * L, 2 * L] });
  p.print(t.mark, { color: c.accent, tooth: 0.2, shift: [3 * L, 2 * L] });
  const tone = averager(toneField(p, s, -0.35), w, h, -0.35), unit = u / 9, ox = (place.x % unit) - unit, oy = (place.y % unit) - unit;
  const x0 = place.x + e.left * place.size, x1 = place.x + e.right * place.size, span = x1 - x0, hot = averager(t.mark, w, h);
  let dots = '', warm = '';
  const visit = (x: number, y: number, s: number, depth: number) => {
    const cx = x + s / 2, cy = y + s / 2, along = (cx - x0) / span + (low * lean * (cy - h / 2)) / h + (fbm(cx / (0.2 * u) + salt, cy / (0.2 * u)) - 0.5) * 0.5;
    const want = 1 + ease(0, 0.24, along) + ease(0.22, 0.46, along) + ease(0.5, 0.8, along);
    if (depth < Math.round(want)) { const q = s / 2; visit(x, y, q, depth + 1); visit(x + q, y, q, depth + 1); visit(x, y + q, q, depth + 1); visit(x + q, y + q, q, depth + 1); return; }
    const v = tone(x, y, s);
    if (v > -0.2) {
      // On a dark page the dots are light, and would hide the marked part. There it is shaded in dark ones.
      const d = clamp((v + 0.2) / 1.2), inverse = night && hot(x, y, s) < 110, R = s * 0.66 * sqrt(inverse ? clamp(1.08 - d) : d ** 1.12);
      if (R > s * 0.08) { if (night && !inverse) warm += discPath(cx, cy, R); else dots += discPath(cx, cy, R); }
      return;
    }
    // Loose dots on the far side, thinning out.
    const roll = lattice(Math.round(cx * 5) + salt, Math.round(cy * 5)), near = clamp(1 - hypot(cx - x0, (cy - h / 2) * 0.8) / (0.75 * u));
    if (along < 0.25 && roll < 0.42 * near) dots += discPath(cx, cy, s * (0.08 + 0.3 * roll / 0.42));
  };
  for (let y = oy; y < h; y += unit) for (let x = ox; x < w; x += unit) visit(x, y, unit, 0);
  p.draw(fill(dots), { color: ink, tooth: 0.22 });
  if (warm) p.draw(fill(warm), { color: deep, tooth: 0.22 });
  if (isPlain({ subject, fills })) { // one cell of the screen, filled in
    const q = unit / 2, cell = (v: number, o: number) => o + Math.floor((v - o) / q) * q;
    p.draw(fill(rectPath(cell(place.x + e.look[0] * place.size, ox), cell(place.y + e.look[1] * place.size, oy), q, q)), { color: c.accent, tooth: 0.12 });
  }
}

/** Two inks, two screens, and a printer who let the second one slip. */
function overprint({ p, r, subject }: Job): void {
  const { f, w, h, palette: c } = p, u = f.min, { pale, deep } = ends(p);
  const slip = r.range(0.042, 0.06) * u, turn = r.range(-0.5, 0.5), wide = r.chance(0.5);
  p.lay(pale);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.12, 0.1, 0.74, 0.8], featured: [0.36, 0.08, 0.48, 0.84], header: [0.41, 0.07, 0.42, 0.86] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), s = subject(f, place), dx = slip * Math.cos(turn), dy = slip * Math.sin(turn);
  // A block of flat colour that the picture is printed across.
  const block = per<[number, number]>(f, { square: [0.3, 0.7], featured: [0.5, 0.36], header: [0.52, 0.32] });
  p.draw(fill(wide ? rectPath(-9, 0.5 * h, w + 18, h) : rectPath(block[0] * w, -9, block[1] * w + 20, h + 18)), { color: c.second, tooth: 0.25, alpha: 0.9 });
  const tone = averager(toneField(p, s, -1), w, h, -1), pitch = u / 62, read = (x: number, y: number) => tone(x - pitch / 2, y - pitch / 2, pitch);
  const all = silhouette(p, s);
  const wash = screen(f, pitch * 1.12, 15, (x, y) => { const v = read(x - dx, y - dy); return v < -0.4 ? 0 : 0.34 + 0.75 * max(0, v); });
  const line = screen(f, pitch, 72, (x, y) => { const v = read(x + dx, y + dy); return v < -0.4 ? 0 : max(0.05, 0.98 * max(0, v) ** 1.3); });
  p.print(all, { color: p.tint(pale, '#FFFFFF', 0.4), tooth: 0.1, shift: [dx * 0.2, dy * 0.2], alpha: 0.85 });
  p.draw(wash, { color: c.accent, multiply: true, tooth: 0.22 });
  p.draw(line, { color: deep, multiply: true, tooth: 0.2 });
}

/** The page changes ink half way, and the dots with it. */
function inversion({ p, r, subject, fills }: Job): void {
  const { f, w, h, palette: c } = p, u = f.min, L = f.line, { pale, deep } = ends(p);
  const kind = r.int(0, 2), flip = r.chance(0.5), warm = r.chance(0.5), tilt = r.range(0.25, 0.5) * (r.chance(0.5) ? 1 : -1);
  const light = warm ? c.second : pale;
  p.lay(light);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.1, 0.09, 0.8, 0.82], featured: [0.35, 0.07, 0.5, 0.86], header: [0.4, 0.06, 0.44, 0.88] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), s = subject(f, place), e = extentOf(subject), t = poster(p, s);
  const mx = place.x + ((e.left + e.right) / 2) * place.size, my = place.y + ((e.top + e.bottom) / 2) * place.size, R = 0.36 * u;
  const past = (x: number, y: number) => (kind === 0 ? x - mx : kind === 1 ? x - mx + (y - my) * tilt * 1.6 : R - hypot(x - mx + 0.1 * u, y - my + 0.06 * u)) * (flip && kind < 2 ? -1 : 1);
  const half = p.shade((x, y) => clamp(past(x, y) / (kind === 1 ? hypot(1, tilt * 1.6) : 1) + 0.5));
  p.lay(deep, half, { shadow: 0 });
  // Colour sits flat under the dots on both sides.
  if (fills[2] || fills[0]) p.print(fills[0] === 'accent' ? t.all : t.mark, { color: c.accent, tooth: 0.2, shift: [2.4 * L, 1.8 * L] });
  if (fills[0] !== 'accent') { const paper = p.tint(pale, '#FFFFFF', 0.35); p.print(t.all.map((v, i) => (half[i]! > 127 || t.mark[i]! > 100 ? 0 : v)), { color: paper, tooth: 0.15 }); }
  const pitch = u / 66, over = (field: ArrayLike<number>, beyond?: number) => { const mean = averager(field, w, h, beyond); return (x: number, y: number) => mean(x - pitch / 2, y - pitch / 2, pitch); };
  // Light dots would hide the marked part, so it keeps its dark ones on both sides.
  const read = over(toneField(p, s, -1), -1), hot = over(t.mark), inked = (x: number, y: number) => past(x, y) <= 0 || hot(x, y) > 70;
  p.draw(screen(f, pitch, 45, (x, y) => { const v = read(x, y); return v < -0.35 || !inked(x, y) ? 0 : hot(x, y) > 70 ? 0.36 * max(0, v) : max(0.03, 1.15 * max(0, v) ** 1.15); }), { color: deep, tooth: 0.15 });
  p.draw(screen(f, pitch, 45, (x, y) => { const v = read(x, y); return v < -0.35 || inked(x, y) ? 0 : max(0.05, 1.15 * (1 - max(0, v)) ** 1.2); }), { color: pale, tooth: 0.15 });
  if (isPlain({ subject, fills })) {
    const { only, keep, dark } = lens(p, subject, s, place, 0.12 * u);
    p.draw(screen(f, pitch, 45, (x, y) => { const v = max(0, read(x, y)); return keep(x, y) ? 0.02 + 0.2 * (dark ? 1 - v : v) : 0; }), { only, tooth: 0.15 });
  }
}

export const SCREEN_LAYOUTS = ['resolve', 'overprint', 'inversion'] as const;
export const dots: Press = (job) => ({ resolve, overprint, inversion })[job.layout as (typeof SCREEN_LAYOUTS)[number]](job);
