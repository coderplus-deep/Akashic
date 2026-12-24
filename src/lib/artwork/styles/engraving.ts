import type { Proof } from '../primitives.ts';
import { per } from '../composition.ts';
import { wear, wheatCoin } from '../motifs/figures.ts';
import { type EngraveOptions, type Place, type Subject, type Surface, engrave, extentOf, fit, hypot } from '../relief.ts';
import type { Rand } from '../seed.ts';
import { arcPath, at, clipped, discPath, fill, group, path, rectPath, starPath, stroke, dashes } from '../svg.ts';
import type { Pt } from '../types.ts';
import { type Job, type Press, clamp, isPlain, lens, spotsOn, ticks } from './press.ts';

const TAU = Math.PI * 2, RAD = Math.PI / 180;

/** One coin struck again and again, each impression smaller, fainter and worth less. */
export function coinErosion(p: Proof, r: Rand, layout = 'falling'): void {
  const { f, w, h, palette: c } = p, L = f.line, row = f.wide;
  p.lay(layout === 'night' ? c.ink : c.paper);
  const first = per(f, { square: 0.285, featured: 0.385, header: 0.42, portrait: 0.34, social: 0.37 }) * f.min, shrink = per(f, { square: 0.6, featured: 0.62, header: 0.655 });
  const seed = r.int(1, 999), coins: { x: number; y: number; r: number }[] = [];
  let x = per(f, { square: 0.325, featured: 0.225, header: 0.19, portrait: 0.37 }) * w, y = per(f, { square: 0.32, featured: 0.5, header: 0.5, portrait: 0.31 }) * h, a = 0.6;
  for (let size = first; size > 0.022 * f.min; ) {
    coins.push({ x, y, r: size });
    const next = size * shrink, reach = (size + next) * (row ? 0.87 : 0.83);
    if (row) { const foot = y + size; x += Math.sqrt(Math.max(0, reach * reach - (size - next) ** 2)); y = foot - next; } else { x += Math.cos(a) * reach; y += Math.sin(a) * reach; a += 0.09; }
    size = next;
  }
  // Keep the last one on the page, even if the first then runs off the edge.
  const end = coins[coins.length - 1]!, spill = Math.max(0, end.x + end.r - (w - 0.06 * f.min));
  for (const coin of coins) coin.x -= spill;
  const off = 0.011 * f.min, lean = row ? 0.2 : 0.85;
  coins.forEach((coin, k) => {
    const fade = k / (coins.length - 1), last = k === coins.length - 1;
    if (last) { p.draw(fill(discPath(coin.x, coin.y, coin.r)), { color: c.accent, tooth: 0.2 }); return; }
    // Loss starts at the leading edge and works inwards.
    const lost = (X: number, Y: number) => {
      const u = (X - coin.x) / coin.r, v = (Y - coin.y) / coin.r, edge = Math.min(1.1, hypot(u, v)), side = (u * Math.cos(lean) + v * Math.sin(lean)) / Math.max(0.2, edge);
      return wear(u * 1.5, v * 1.5, seed + k * 13) - (0.17 + 0.16 * fade) - (0.2 + 0.24 * fade) * edge ** 4 * Math.max(0, 0.3 + side);
    };
    const disc = p.shade((X, Y) => {
      const d = coin.r * 0.985 - hypot(X - coin.x - off, Y - coin.y - off * 0.7);
      return d < -1 ? 0 : Math.min(1, d + 0.5) * Math.max(0, Math.min(1, (lost(X, Y) + 0.07) * coin.r * 0.5 + 0.5));
    });
    p.print(disc, { color: c.second, tooth: 0.25 + fade * 0.35 });
    const s = wheatCoin(1 - fade * 0.95, fade, seed)(f, { x: coin.x, y: coin.y, size: coin.r }, 2);
    const plate = { body: false, pitch: (5.4 - fade * 1.2) * L, outline: 1.9 * L, tooth: 0.4 } as const;
    if (layout !== 'night') { engrave(p, s, { ...plate, color: c.ink, keep: (X, Y) => lost(X, Y) > 0 }); return; }
    const on = (X: number, Y: number) => disc[Y * w + X]! > 127;
    engrave(p, s, { ...plate, color: c.ink, negative: false, keep: (X, Y) => on(X, Y) && lost(X, Y) > 0 });
    engrave(p, s, { ...plate, color: c.paper, negative: false, keep: (X, Y) => !on(X, Y) && lost(X, Y) > 0 });
  });
}

/** An astrolabe too large for the page, sighted on the one star in an empty quarter of the sky. */
export function celestialDial(p: Proof, r: Rand): void {
  const { f, w, h, palette: c } = p, L = f.line;
  p.lay(c.paper);
  const cx = per(f, { square: 0.33, featured: 0.33, header: 0.34, portrait: 0.34 }) * w, cy = per(f, { square: 0.68, featured: 0.74, header: 0.86, portrait: 0.7 }) * h;
  const R = per(f, { square: 0.56, featured: 0.7, header: 0.86, portrait: 0.62 }) * f.min;
  const sx = per(f, { square: 0.83, featured: 0.79, header: 0.77, portrait: 0.82 }) * w, sy = per(f, { square: 0.17, featured: 0.2, header: 0.21, portrait: 0.16 }) * h, aim = Math.atan2(sy - cy, sx - cx);
  const Re = (R * 0.885) / 1.524, latitude = r.pick([23.2, 26.9, 28.6, 25.3]) * RAD; // plates for Ujjain, Jaipur, Delhi and Varanasi

  // The plate, with its true stereographic net of altitude and azimuth.
  p.lay(p.tint(c.paper, c.second, 0.5), fill(discPath(cx, cy, R)), { shadow: 1.5 });
  let net = '', bold = '';
  for (let a = 0; a < 90; a += 6) {
    const k = Re / (Math.sin(latitude) + Math.sin(a * RAD)), circle = arcPath(cx, cy - k * Math.cos(latitude), k * Math.cos(a * RAD), 0, TAU);
    if (a % 30) net += stroke(circle, 1 * L); else bold += stroke(circle, 2 * L);
  }
  const zenith = discPath(cx, cy - (Re * Math.cos(latitude)) / Math.sin(latitude), Re / Math.sin(latitude));
  let azimuths = '';
  for (let a = -80; a < 90; a += 10) {
    const k = Re / Math.cos(latitude);
    azimuths += stroke(arcPath(cx + k * Math.tan(a * RAD), cy + Re * Math.tan(latitude), Math.abs(k / Math.cos(a * RAD)), 0, TAU), 0.9 * L);
  }
  const inner = discPath(cx, cy, R * 0.885);
  const pitch = 5.2 * L, glow = p.shade((x, y) => { // ruled shade, deepest at the lower left
    const u = (x - cx) / R, v = (y - cy) / R;
    if (u * u + v * v > 0.79) return 0;
    const t = 0.32 + 0.3 * (v - u) + 0.12 * (u * u + v * v), line = Math.abs((((y / pitch) % 1) + 1) % 1 - 0.5) * 2;
    return ((t - line) * pitch) / 2 + 0.5;
  });
  p.print(glow, { color: c.paper, alpha: 0.6, tooth: 0.3 });
  p.draw(clipped(inner, net), { color: c.ink, alpha: 0.6, tooth: 0.4 });
  p.draw(clipped(inner, clipped(zenith, azimuths)), { color: c.ink, alpha: 0.6, tooth: 0.4 });
  p.draw(clipped(inner, bold + stroke(discPath(cx, cy, Re), 1.6 * L) + stroke(discPath(cx, cy, Re * 0.656), 1.6 * L) + stroke(`M${cx} ${cy - R}V${cy + R}M${cx - R} ${cy}H${cx + R}`, 1.2 * L)), { color: c.ink, alpha: 0.8, tooth: 0.5 });

  // The limb: a pale ring divided into degrees.
  const ring = (o: number, i: number) => `${discPath(cx, cy, R * o)}${discPath(cx, cy, R * i)}`;
  const limb = p.lay(c.ink, fill(ring(1, 0.885), 'fill-rule="evenodd"'), { shadow: 0.7 });
  let ticks = '', marks = '';
  const spoke = (t: number, a: number, b: number) => `M${cx + R * a * Math.cos(t)} ${cy + R * a * Math.sin(t)}L${cx + R * b * Math.cos(t)} ${cy + R * b * Math.sin(t)}`;
  for (let d = 0; d < 360; d++) {
    const t = d * RAD;
    ticks += spoke(t, 0.985, d % 10 === 0 ? 0.925 : d % 5 === 0 ? 0.942 : 0.958);
    if (d % 30 === 0) marks += spoke(t, 0.985, 0.9);
  }
  for (const q of [0.985, 0.958, 0.9]) marks += discPath(cx, cy, R * q);
  p.draw(stroke(ticks, 1.25 * L) + stroke(marks, 1.5 * L), { color: c.paper, only: limb, tooth: 0.2 });

  // The star map that turns over the plate: an off-centre circle with pointers.
  const turn = r.range(0, TAU), ex = cx + 0.434 * Re * Math.cos(turn), ey = cy + 0.434 * Re * Math.sin(turn), eR = 1.09 * Re;
  let rete = `<path d="${discPath(ex, ey, eR)}${discPath(ex, ey, eR * 0.915)}" fill-rule="evenodd"/>`, notches = '';
  for (let k = 0; k < 72; k++) { const t = (k / 72) * TAU, q = k % 6 ? 0.965 : 0.93; notches += `M${ex + eR * Math.cos(t)} ${ey + eR * Math.sin(t)}L${ex + eR * q * Math.cos(t)} ${ey + eR * q * Math.sin(t)}`; }
  for (let k = 0; k < 11; k++) { // each a small blade that curls the same way
    const t = turn + 0.35 + (k / 11) * TAU + r.bell() * 0.1, inward = k % 3 !== 1, base: Pt = [ex + eR * 0.957 * Math.cos(t), ey + eR * 0.957 * Math.sin(t)], long = Re * r.range(0.16, 0.27), way = t + (inward ? Math.PI : 0) - 0.55;
    if (!inward && hypot(base[0] + long * Math.cos(way) - cx, base[1] + long * Math.sin(way) - cy) > R * 0.86) continue;
    const near: Pt[] = [], back: Pt[] = [];
    let x = base[0], y = base[1];
    for (let i = 0; i <= 16; i++) {
      const q = i / 16, a = way + q * 1.15, wide = Re * 0.027 * Math.sin(Math.PI * Math.min(1, 0.32 + q * 0.68)) ** 0.8;
      near.push([x - wide * Math.sin(a), y + wide * Math.cos(a)]); back.push([x + wide * Math.sin(a), y - wide * Math.cos(a)]);
      x += (long / 16) * Math.cos(a); y += (long / 16) * Math.sin(a);
    }
    rete += fill(path([...near, ...back.reverse()], true));
  }
  const brass = p.lay(p.tint(c.ink, c.accent, 0.1), clipped(inner, rete), { shadow: 1.1, ink: c.paper });
  p.draw(stroke(notches, 1.3 * L), { color: c.paper, only: brass, tooth: 0.2 });
  p.draw(clipped(inner, stroke(discPath(ex, ey, eR * 0.965), 1.1 * L)), { color: c.paper, only: brass, tooth: 0.2 });

  // The rule, pointing at the observation.
  const half = 0.03 * R, tip = R * 1.035;
  const blade = `M${-tip} 0L${-R * 0.9} ${-half}L${-R * 0.13} ${-half}H${R * 0.13}L${R * 0.9} ${-half * 0.9}L${tip} 0L${R * 0.13} ${half * 0.2}L${-R * 0.1} ${half}L${-R * 0.9} ${half}Z`;
  const deg = aim / RAD, rule = p.lay(c.ink, group(fill(blade) + fill(discPath(0, 0, R * 0.088)) + fill(rectPath(R * 0.66, -half * 1.7, R * 0.026, half * 2.6)) + fill(rectPath(-R * 0.686, -half * 1.7, R * 0.026, half * 2.6)), at(cx, cy, 1, deg)), { shadow: 1.6 });
  let shade = '';
  for (let k = 0; k < 7; k++) shade += `M${-R * 0.9} ${half * (0.15 + k * 0.12)}H${-R * 0.12}M${R * 0.12} ${-half * (0.8 - k * 0.1)}H${R * (0.9 - k * 0.01)}`;
  p.draw(group(stroke(shade, 0.8 * L) + stroke(`${discPath(0, 0, R * 0.074)}${discPath(0, 0, R * 0.052)}`, 1.4 * L) + fill(starPath(0, 0, R * 0.042, 0.2)), at(cx, cy, 1, deg)), { color: c.paper, only: rule, tooth: 0.2 });

  // The line of sight, and the one thing it found.
  const far = hypot(sx - cx, sy - cy), clear = 0.05 * f.min;
  p.draw(stroke(`M${cx + (tip + 0.012 * R) * Math.cos(aim)} ${cy + (tip + 0.012 * R) * Math.sin(aim)}L${cx + (far - clear) * Math.cos(aim)} ${cy + (far - clear) * Math.sin(aim)}`, 1.8 * L, dashes(0.5 * L, 6 * L)), { color: c.accent, tooth: 0 });
  p.draw(fill(starPath(sx, sy, 0.047 * f.min, 0.13)), { color: c.accent, tooth: 0.1 });
}

/* ── The press: any subject, as an atlas plate ──────────────────────── */

/** The same lines again on a disc of the accent, for a subject that has too little of its own. */
function spotlight(p: Proof, subject: Subject, s: Surface, place: Place, R: number, o: EngraveOptions = {}): void {
  const { only, keep, dark } = lens(p, subject, s, place, R);
  engrave(p, s, { ...o, body: false, shadow: false, tooth: 0.25, only, keep, curve: (t) => (dark ? 0.46 : 0.04) + 0.5 * t });
}

/** Too close to see all of it. */
function crop({ p, r, subject, fills }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min;
  const mood = r(), zoom = r.range(1.3, 1.5), left = r.chance(0.5), ground = mood < 0.42 ? c.paper : mood < 0.74 ? c.second : c.ink;
  p.lay(ground);
  const e = extentOf(subject), wide = e.right - e.left, tall = e.bottom - e.top, size = zoom * Math.min((per(f, { square: 0.88, featured: 0.56, header: 0.5 }) * w) / wide, (per(f, { square: 0.88, featured: 1, header: 1.12 }) * h) / tall);
  const { look } = e, tx = per(f, { square: 0.55, featured: 0.62, header: 0.63 }) * w, ty = per(f, { square: 0.47, featured: 0.48, header: 0.5 }) * h;
  // Bring the telling part near the focus, but never leave the page half empty.
  let x = tx - look[0] * size, y = ty - look[1] * size;
  const spareX = per(f, { square: 0.04, featured: 0.22, header: 0.3 }) * w, spareY = 0.05 * h;
  x = clamp(x, Math.min(w - spareX * 0.4 - e.right * size, spareX - e.left * size), Math.max(w - spareX * 0.4 - e.right * size, spareX - e.left * size));
  y = clamp(y, Math.min(h - spareY - e.bottom * size, spareY - e.top * size), Math.max(h - spareY - e.bottom * size, spareY - e.top * size));
  const disc = ground === c.second ? c.paper : c.second, R = per(f, { square: 0.36, featured: 0.42, header: 0.46 }) * u;
  p.draw(fill(discPath(tx + (left ? -0.16 : 0.13) * u, ty - 0.1 * u, R)), { color: disc, tooth: 0.4 });
  const place = { x, y, size }, s = subject(f, place);
  engrave(p, s, { spots: spotsOn(p, fills, ground), shadow: false, tooth: 0.35, pitch: 6.2 * L, outline: 1.9 * L });
  if (isPlain({ subject, fills })) spotlight(p, subject, s, place, 0.14 * u, { pitch: 6.2 * L, outline: 1.9 * L });
  const edge = 0.032 * u;
  p.draw(stroke(ticks([edge, h - edge], [w - edge, h - edge], per(f, { square: 40, featured: 72, header: 90 }), 0.017 * u, -1), 1.1 * L), { alpha: 0.85 });
}

/** The whole of it, with a scale beside it and one part pointed out. */
function specimen({ p, r, subject, fills }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min;
  const panel = r.pick(['side', 'low', 'disc'] as const), night = r.chance(0.3), right = r.chance(0.5);
  p.lay(c.paper, undefined, { laid: true });
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.17, 0.12, 0.72, 0.74], featured: [0.4, 0.1, 0.44, 0.78], header: [0.45, 0.09, 0.38, 0.8] }), place = fit(subject, bx * w, by * h, ba * w, bb * h, [0.5, 1]), e = extentOf(subject);
  const x0 = place.x + e.left * place.size, x1 = place.x + e.right * place.size, y0 = place.y + e.top * place.size, y1 = place.y + e.bottom * place.size, mid = (x0 + x1) / 2;
  const block = night ? c.ink : c.second;
  if (panel === 'side') p.lay(block, fill(rectPath(right ? mid : -20, -20, right ? w : mid + 20, h + 40)), { shadow: 0.6 });
  else if (panel === 'low') p.lay(block, fill(rectPath(-20, y0 + (y1 - y0) * 0.56, w + 40, h)), { shadow: 0.6 });
  else p.lay(block, fill(discPath(mid, (y0 + y1) / 2, 0.39 * u)), { shadow: 0.6 });
  engrave(p, subject(f, place), { spots: spotsOn(p, fills, block), tooth: 0.35, outline: 1.8 * L });
  const sx = Math.max(0.05 * u, x0 - 0.075 * u);
  p.draw(stroke(ticks([sx, y1], [sx, y0], 30, 0.02 * u, 1), 1.2 * L), {});
  const mx = place.x + e.look[0] * place.size, my = place.y + e.look[1] * place.size, ex = Math.min(w - 0.075 * u, x1 + 0.07 * u), ey = Math.max(0.09 * u, my - 0.12 * u);
  p.draw(stroke(`M${mx} ${my}L${ex} ${ey}`, 1.3 * L, dashes(0.5 * L, 5 * L)), { tooth: 0.1 });
  p.draw(fill(discPath(mx, my, 3.4 * L)), { tooth: 0 });
  p.draw(fill(discPath(ex, ey, 0.021 * u)), { color: c.accent, tooth: 0.1 });
  p.draw(stroke(discPath(ex, ey, 0.021 * u), 1.6 * L), { tooth: 0.1 });
}

/** One half drawn as it looks, the other as it is measured. */
function section({ p, r, subject, fills }: Job): void {
  const { f, w, h, palette: c } = p, L = f.line, u = f.min;
  const flip = r.chance(0.5), night = r.chance(0.7), shift = r.range(-0.05, 0.05);
  p.lay(c.paper, undefined, { laid: true });
  const [bx, by, ba, bb] = per<[number, number, number, number]>(f, { square: [0.11, 0.11, 0.78, 0.78], featured: [0.34, 0.1, 0.5, 0.8], header: [0.4, 0.09, 0.44, 0.82] }), place = fit(subject, bx * w, by * h, ba * w, bb * h), e = extentOf(subject);
  const x0 = place.x + e.left * place.size, x1 = place.x + e.right * place.size, y0 = place.y + e.top * place.size, y1 = place.y + e.bottom * place.size, cut = x0 + (x1 - x0) * (0.5 + shift);
  const plan = p.lay(night ? c.ink : c.second, fill(rectPath(flip ? -20 : cut, -20, flip ? cut + 20 : w, h + 40)), { shadow: 0.8 }), drawn = (X: number) => (flip ? X >= cut : X < cut);
  const q = u / 30;
  let grid = '';
  for (let x = cut % q; x < w; x += q) grid += `M${x} 0V${h}`;
  for (let y = (h / 2) % q; y < h; y += q) grid += `M0 ${y}H${w}`;
  p.draw(stroke(grid, 0.7 * L), { only: plan, alpha: night ? 0.2 : 0.3 });
  const s = subject(f, place);
  engrave(p, s, { spots: spotsOn(p, fills, c.paper), shadow: false, tooth: 0.35, keep: drawn });
  engrave(p, s, { body: false, spots: { 2: c.accent }, shadow: false, negative: false, pitch: 13 * L, outline: 2 * L, tooth: 0.2, curve: () => 0.3, keep: (X) => !drawn(X) });
  const axis = stroke(`M${cut} ${Math.max(0, y0 - 0.07 * u)}V${Math.min(h, y1 + 0.07 * u)}`, 1.8 * L, dashes(16 * L, 5 * L, 2 * L, 5 * L));
  p.draw(axis, { color: c.accent, tooth: 0 });
  const span = flip ? [x0, cut] : [cut, x1], y = Math.min(h - 0.045 * u, y1 + 0.045 * u);
  p.draw(stroke(`M${span[0]} ${y}H${span[1]}M${span[0]} ${y - 0.014 * u}V${y + 0.014 * u}M${span[1]} ${y - 0.014 * u}V${y + 0.014 * u}`, 1.4 * L), { tooth: 0.1 });
  if (isPlain({ subject, fills })) spotlight(p, subject, s, place, 0.11 * u);
  else p.draw(stroke(discPath(place.x + e.look[0] * place.size, place.y + e.look[1] * place.size, 0.05 * u), 1.8 * L), { color: c.accent, tooth: 0 });
}

export const PLATE_LAYOUTS = ['crop', 'specimen', 'section'] as const;
export const plate: Press = (job) => ({ crop, specimen, section })[job.layout as (typeof PLATE_LAYOUTS)[number]](job);
