import type { Proof } from '../primitives.ts';
import { per } from '../composition.ts';
import { engrave, extentOf, fit, hypot, silhouette } from '../relief.ts';
import { type Rand, lattice } from '../seed.ts';
import { arcPath, clipped, discPath, fill, path, raster, rectPath, stroke } from '../svg.ts';
import { blur } from '../textures.ts';
import type { Pt } from '../types.ts';
import { type Job, type Press, averager, clamp, contours, ends, grown, outside, spotsOn, toneField } from './press.ts';

const TAU = Math.PI * 2;

/** Two bundles of fine waves on a chart recorder's paper, slipping in and out of step. */
export function waveDrift(p: Proof, r: Rand): void {
  // Dark on light whatever the palette: the two bundles are overprinted, which needs a pale sheet.
  const { f, w, h, palette: c } = p, L = f.line, { pale, deep } = ends(p);
  p.lay(c.second);
  // The chart: a strip of paper with drive holes, faded rules and the curved time lines a swinging pen needs.
  const top = per(f, { square: 0.09, featured: 0.1, header: 0.11 }) * h, foot = h - top, edge = 0.036 * f.min, step = f.min / 13;
  let holes = '';
  for (let x = step * 0.4; x < w; x += step) for (const y of [top + edge, foot - edge]) holes += discPath(x, y, 0.0125 * f.min);
  const sheet = p.lay(pale, `<path d="${rectPath(-20, top, w + 40, foot - top)}${holes}" fill-rule="evenodd"/>`, { shadow: 1.1 });
  const a = top + edge * 2.1, b = foot - edge * 2.1, band = rectPath(-9, a, w + 18, b - a);
  let fine = '', heavy = '';
  const rows = 40, arm = (b - a) * 1.25;
  for (let k = 0; k <= rows; k++) { const d = `M0 ${a + ((b - a) * k) / rows}H${w}`; if (k % 5) fine += d; else heavy += d; }
  let k = 0;
  for (let x = -arm * 0.3; x < w + arm; x += (b - a) / 20, k++) { const d = arcPath(x + arm, (a + b) / 2, arm, Math.PI - 0.46, Math.PI + 0.46); if (k % 4) fine += d; else heavy += d; }
  p.draw(clipped(band, stroke(fine, 0.8 * L)), { color: c.accent, alpha: 0.3, only: sheet });
  p.draw(clipped(band, stroke(heavy, 1.3 * L)), { color: c.accent, alpha: 0.42, only: sheet });

  // Two stations a few hertz apart.
  const mid = (a + b) / 2, reach = (b - a) * 0.27, waves = per(f, { square: 3.1, featured: 5.4, header: 7.6 }), slip = per(f, { square: 0.8, featured: 1.4, header: 1.9 }), meet = per(f, { square: 0.63, featured: 0.66, header: 0.64 }) + r.range(-0.03, 0.03), start = r.range(0, TAU);
  const lines = per(f, { square: 19, featured: 21, header: 21 }), spread = (b - a) * 0.0165;
  const train = (cycles: number, lean: number) => {
    let out = '';
    for (let i = 0; i < lines; i++) {
      const o = i - (lines - 1) / 2, pts: Pt[] = [];
      for (let x = -10; x <= w + 10; x += Math.max(4, w / 330)) {
        const t = x / w - meet, swell = 1 + 0.16 * Math.cos(t * TAU * 0.8 + lean);
        pts.push([x, mid + reach * swell * Math.sin(start + t * TAU * cycles) + o * spread * (1 + 0.55 * Math.sin(t * TAU * 0.55 + lean * 2))]);
      }
      out += path(pts);
    }
    return stroke(out, 1.75 * L);
  };
  p.draw(train(waves + slip, 0.5), { color: c.accent, multiply: true, tooth: 0.35 });
  p.draw(train(waves, -0.4), { color: deep, multiply: true, tooth: 0.35 });

  // The instant they agree.
  const x = meet * w, y = mid + reach * Math.sin(start), size = 0.032 * f.min;
  p.draw(stroke(`M${x} ${a}V${b}`, 1.5 * L), { color: deep, tooth: 0.2, alpha: 0.8 });
  p.draw(fill(discPath(x, y, size * 1.55)), { color: pale, tooth: 0 });
  p.draw(fill(discPath(x, y, size * 1.02)), { color: c.second, tooth: 0.1 });
  p.draw(stroke(`${discPath(x, y, size * 1.02)}M${x - size * 1.55} ${y}h${size * 3.1}M${x} ${y - size * 1.55}v${size * 3.1}`, 1.8 * L), { color: deep, tooth: 0.05 });
}

/* ── The press: any subject, as a disturbance in a pattern ──────────── */

const { PI, abs, cos, floor, max, sin } = Math;

/** Straight lines that begin to vibrate wherever the subject is. One line answers louder than the rest. */
function resonance({ p, r, subject }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, { pale, deep } = ends(p);
  const mood = r.pick([0, 0, 1, 2]), start = r.range(0, TAU), ring = r.range(0.8, 1.2);
  const ground = [deep, pale, c.second][mood]!, ink = mood === 0 ? pale : deep;
  p.lay(ground);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.09, 0.09, 0.82, 0.82], featured: [0.34, 0.07, 0.52, 0.86], header: [0.39, 0.06, 0.46, 0.88] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), e = extentOf(subject);
  const s = subject(f, place), rows = per(f, { square: 46, featured: 42, header: 38, portrait: 56 }), gap = h / rows, tone = averager(toneField(p, s, -1), w, h, -1), dark = mood === 0;
  p.print(silhouette(p, s), { color: mood === 1 ? c.second : p.tint(ground, mood === 2 ? pale : c.second, mood === 2 ? 0.5 : 0.3), tooth: 0.2 });
  const wave = gap * 0.6, my = e.mark ? place.y + e.mark[1] * place.size : place.y + (e.top * 0.55 + e.bottom * 0.45) * place.size, loud = floor(my / gap), x1 = place.x + e.right * place.size, x0 = place.x + e.left * place.size;
  const still: Pt[][] = [], moved: Pt[][] = [];
  let one: Pt[] = [];
  for (let k = 0; k < rows; k++) {
    const y = (k + 0.5) * gap, row: Pt[] = [];
    let phase = start + k * 2.4, part: Pt[] = [], live = false;
    const end = () => { if (part.length > 1) (live ? moved : still).push(part); part = part.slice(-1); };
    for (let x = -4; x <= w + 4; x += wave / 6) {
      const v = tone(x - gap * 0.4, y - gap * 0.45, gap * 0.9), here = v > -0.4;
      if (here !== live) { end(); live = here; }
      let amp = here ? 0.14 + 0.86 * (dark ? 1 - max(0, v) : max(0, v)) ** 1.1 : 0;
      if (k === loud && !here) { const away = x < x0 ? x0 - x : x > x1 ? x - x1 : 0; amp = 0.04 + 1.05 * Math.exp((-away * 4.4 * ring) / w); }
      phase += TAU / 6;
      const point: Pt = [x, y + amp * gap * 0.6 * sin(phase)];
      part.push(point); row.push(point);
    }
    if (k === loud) { one = row; part = []; } else end();
  }
  p.draw(stroke(still.map((q) => path(q)).join(''), 1.1 * L), { color: ink, tooth: 0.2, alpha: 0.5 });
  p.draw(stroke(moved.map((q) => path(q)).join(''), 2.05 * L), { color: ink, tooth: 0.15 });
  p.draw(stroke(path(one), 3.6 * L), { color: c.accent, tooth: 0.1 });
}

/** Two sets of rings pass through each other, and the shape is where they disagree. */
function interference({ p, r, subject }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min, { pale, deep } = ends(p);
  const mood = r.pick([0, 1, 2]), turn = r.range(0, TAU), far = r.range(0.5, 0.62) * u, ground = [pale, c.second, deep][mood]!, ink = mood === 2 ? pale : deep;
  p.lay(ground);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.1, 0.09, 0.8, 0.82], featured: [0.35, 0.07, 0.5, 0.86], header: [0.4, 0.06, 0.44, 0.88] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), e = extentOf(subject), s = subject(f, place), tone = toneField(p, s, 0), all = silhouette(p, s);
  const mx = place.x + ((e.left + e.right) / 2) * place.size, my = place.y + ((e.top + e.bottom) / 2) * place.size, a: Pt = e.mark ? [place.x + e.mark[0] * place.size, place.y + e.mark[1] * place.size] : [mx + 0.1 * u * cos(turn), my + 0.1 * u * sin(turn)], b: Pt = [mx + far * cos(turn), my + far * 0.8 * sin(turn)];
  const pitch = 7 * L, line = (d: number, half: number) => { const q = abs(d / pitch - Math.round(d / pitch)) * pitch; return clamp(half - q + 0.5); };
  // Outside, both sets run on. Inside, only one, and its weight follows the light.
  const quiet = p.shade((x, y) => { const i = floor(y) * w + floor(x), away = 1 - all[i]! / 255; return away * line(hypot(x - a[0], y - a[1]), 0.62 * L); });
  const other = p.shade((x, y) => { const i = floor(y) * w + floor(x), away = 1 - all[i]! / 255, d = hypot(x - b[0], y - b[1]); return away * line(d, 0.95 * L) * clamp(1.5 - d / (0.95 * u)); });
  const body = p.shade((x, y) => { const i = floor(y) * w + floor(x); if (!all[i]) return 0; const t = mood === 2 ? 1 - tone[i]! : tone[i]!; return (all[i]! / 255) * line(hypot(x - a[0], y - a[1]) + pitch * 0.5, (0.09 + 0.45 * t ** 1.1) * pitch); });
  p.print(all, { color: mood === 0 ? c.second : mood === 1 ? pale : p.tint(deep, c.second, 0.5), tooth: 0.2, alpha: 0.95 });
  p.print(quiet, { color: ink, tooth: 0.2, alpha: mood === 2 ? 0.42 : 0.7 });
  p.print(other, { color: c.accent, tooth: 0.2 });
  p.print(body, { color: ink, tooth: 0.15 });
}

/** A steady current parts around the subject and closes again behind it. */
function divergence({ p, r, subject, fills }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min, { pale, deep } = ends(p);
  const mood = r.pick([0, 1, 2]), salt = r.range(0, 50), tilt = r.range(-0.12, 0.12), ground = [c.second, pale, deep][mood]!, ink = mood === 2 ? pale : deep;
  p.lay(ground);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.17, 0.17, 0.66, 0.66], featured: [0.38, 0.14, 0.44, 0.72], header: [0.42, 0.13, 0.38, 0.74] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), e = extentOf(subject), s = subject(f, place), all = silhouette(p, s);
  const mx = place.x + ((e.left + e.right) / 2) * place.size, my = place.y + ((e.top + e.bottom) / 2) * place.size, d = blur(outside(all, w, h), w, h, 0.02 * u), field = new Float32Array(w * h), wide = 0.16 * u;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, Y = y - my - tilt * (x - mx), k = 1 - Math.exp(-max(0, d[i]! - 0.012 * u) / wide);
    field[i] = d[i]! < 0.013 * u ? NaN : Y * k + 0.012 * u * sin((x / u) * 5 + salt);
  }
  const step = u / 34;
  p.print(contours(p, field, step, (n) => (n % 4 === 0 ? 2.3 : 1.25) * L), { color: ink, tooth: 0.2, alpha: 0.9 });
  // One line of the current, picked out.
  const one = Math.round((e.top * place.size * 0.55) / step) || -4;
  p.print(contours(p, field, step, (n) => (n === one ? 4.4 * L : 0)), { color: c.accent, tooth: 0.1 });
  p.lay(mood === 1 ? c.second : pale, grown(all, w, h, 0.008 * u), { shadow: 1.1 });
  engrave(p, s, { spots: spotsOn(p, fills, mood === 1 ? c.second : pale), shadow: false, body: false, tooth: 0.25, outline: 1.8 * L });
}

/** Rings that pass behind the subject and in front of it, each at its own tilt. One carries a body. */
function orbits({ p, r, subject, fills }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min, { pale, deep } = ends(p);
  const mood = r.pick([0, 0, 1, 2]), slim = r.range(0.24, 0.34), lean = r.range(-24, -8) * (r.chance(0.5) ? 1 : -1), drift = r.range(-1.5, 1.5), where = r.range(0.55, 1.05), side = r.chance(0.5) ? 1 : -1, ground = [deep, c.second, pale][mood]!, ink = mood === 0 ? pale : deep, salt = r.int(1, 900);
  p.lay(ground);
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.2, 0.17, 0.6, 0.66], featured: [0.41, 0.13, 0.38, 0.72], header: [0.44, 0.12, 0.34, 0.74] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), e = extentOf(subject), s = subject(f, place), all = silhouette(p, s);
  const x = place.x + ((e.left + e.right) / 2) * place.size, y = place.y + ((e.top + e.bottom) / 2) * place.size, count = per(f, { square: 10, featured: 14, header: 16 }), pick = 3;
  // Each ring in two halves: the far one is covered by the subject, the near one covers it.
  const half = (k: number, near: boolean) => {
    const a = u * (0.35 + 0.074 * k + 0.004 * k * k), b = a * slim, t = ((lean + drift * k) * PI) / 180, pts: Pt[] = [];
    for (let i = 0; i <= 72; i++) { const q = (near ? 0 : PI) + (PI * i) / 72, X = a * cos(q), Y = b * sin(q); pts.push([x + X * cos(t) - Y * sin(t), y + X * sin(t) + Y * cos(t)]); }
    return pts;
  };
  const weight = (k: number) => (k === pick ? 3.4 : k % 3 === 1 ? 2 : 1.2) * L, thin = (near: boolean) => { let d = ''; for (let k = 0; k < count; k++) if (k !== pick) d += stroke(path(half(k, near)), weight(k)); return d; };
  p.draw(thin(false), { color: ink, tooth: 0.2, alpha: 0.8 });
  p.draw(stroke(path(half(pick, false)), weight(pick)), { color: c.accent, tooth: 0.05 });
  engrave(p, s, { body: mood === 0 ? undefined : p.tint(pale, '#FFFFFF', 0.3), spots: spotsOn(p, fills, ground), shadow: false, tooth: 0.3, outline: 1.9 * L });
  let gaps = '';
  for (let k = 0; k < count; k++) gaps += stroke(path(half(k, true)), weight(k) + 3.6 * L);
  const cased = raster(gaps, w, h);
  p.print(cased.map((v, i) => (v * all[i]!) / 255), { color: ground, tooth: 0 });
  p.draw(thin(true), { color: ink, tooth: 0.2, alpha: 0.9 });
  const front = half(pick, true);
  p.draw(stroke(path(front), weight(pick)), { color: c.accent, tooth: 0.05 });
  const body = front[floor(((side > 0 ? where : PI - where) / PI) * 72)]!;
  p.lay(c.accent, fill(discPath(body[0], body[1], 0.04 * u)), { shadow: 0.9 });
  let small = '';
  for (const k of [1, 5, 8]) { const q = half(k, lattice(k, salt) < 0.5)[floor(8 + lattice(k + 9, salt) * 56)]!; small += discPath(q[0], q[1], (0.008 + 0.007 * lattice(k + 5, salt)) * u); }
  p.draw(fill(small), { color: ink, tooth: 0.05 });
}

export const FIELD_LAYOUTS = ['interference', 'divergence', 'resonance', 'orbits'] as const;
export const fields: Press = (job) => ({ interference, divergence, resonance, orbits })[job.layout as (typeof FIELD_LAYOUTS)[number]](job);
