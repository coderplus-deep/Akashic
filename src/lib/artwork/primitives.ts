import type { Frame } from './composition.ts';
import { blend, contrast, isDark, rgb } from './palettes.ts';
import type { Rand } from './seed.ts';
import { raster } from './svg.ts';
import { TILE, blur, tiles } from './textures.ts';
import type { Hex, Palette } from './types.ts';

/** A piece of paper in the design. The first one is the page itself. */
export interface Sheet {
  color: Hex;
  /** The ink that reads on this sheet. */
  ink: Hex;
  dark: boolean;
}

export interface SheetOptions {
  /** Contact shadow under the sheet, 0 for paper printed as one piece. */
  shadow?: number;
  /** Fine horizontal lines, as in laid writing paper. */
  laid?: boolean;
  grain?: number;
  ink?: Hex;
}

export interface InkOptions {
  /** A colour, or `auto` for whichever ink suits the sheet beneath. */
  color?: Hex | 'auto';
  alpha?: number;
  /** How unevenly the ink takes, 0 solid to 1 worn. */
  tooth?: number;
  /** Misregistration in pixels. */
  shift?: [number, number];
  /** Overprint: darkens what is beneath, as transparent ink does. */
  multiply?: boolean;
  /** Print only on this sheet. */
  only?: number;
}

/**
 * One impression being pulled: sheets of paper are laid down, then inks are
 * printed over them. Everything is coverage in, colour out.
 */
export class Proof {
  readonly w: number;
  readonly h: number;
  readonly f: Frame;
  readonly palette: Palette;
  readonly rand: Rand;
  readonly sheets: Sheet[] = [];
  /** Index of the uppermost sheet at each pixel. */
  readonly top: Uint8Array;
  readonly rgb: Float32Array;

  constructor(f: Frame, palette: Palette, rand: Rand) {
    this.f = f; this.w = f.w; this.h = f.h; this.palette = palette; this.rand = rand;
    this.top = new Uint8Array(f.w * f.h);
    this.rgb = new Float32Array(f.w * f.h * 3);
  }

  /** The palette ink that reads best on a colour. */
  inkOn(color: Hex): Hex {
    const { ink, paper } = this.palette;
    return contrast(color, ink) >= contrast(color, paper) ? ink : paper;
  }

  /** Lays a sheet of paper. `shape` is an SVG fragment or a coverage layer; without one it covers the page. */
  lay(color: Hex, shape?: string | Uint8Array, o: SheetOptions = {}): number {
    const { w, h, rgb: px, top } = this;
    const id = this.sheets.length;
    this.sheets.push({ color, ink: o.ink ?? this.inkOn(color), dark: isDark(color) });
    const cover = typeof shape === 'string' ? raster(shape, w, h) : shape;
    const shadow = o.shadow ?? 1;
    if (cover && shadow) {
      const r = 7 * this.f.line, soft = blur(cover, w, h, r), dx = Math.round(2.2 * this.f.line), dy = Math.round(3.4 * this.f.line);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (cover[i] === 255) continue;
        const s = soft[Math.max(0, y - dy) * w + Math.max(0, x - dx)]!;
        if (s < 1) continue;
        const k = 1 - 0.34 * shadow * Math.min(1, s / 255) ** 1.35;
        px[i * 3] = px[i * 3]! * k; px[i * 3 + 1] = px[i * 3 + 1]! * k; px[i * 3 + 2] = px[i * 3 + 2]! * k;
      }
    }
    const [r, g, b] = rgb(color), { grain, mottle } = tiles();
    const dark = isDark(color), amount = (o.grain ?? 1) * (dark ? 0.085 : 0.05), cloud = dark ? 0.09 : 0.035;
    const ox = this.rand.int(0, TILE - 1), oy = this.rand.int(0, TILE - 1), mx = this.rand.int(0, TILE - 1), my = this.rand.int(0, TILE - 1);
    const M = TILE - 1, zoom = 0.5, chain = 5.2 * this.f.line;
    for (let y = 0; y < h; y++) {
      const laid = o.laid ? 0.008 * Math.sin((y / chain) * Math.PI * 2) : 0;
      for (let x = 0; x < w; x++) {
        const i = y * w + x, a = cover ? cover[i]! / 255 : 1;
        if (a === 0) continue;
        const t = 1 + grain[((y + oy) & M) * TILE + ((x + ox) & M)]! * amount
          + mottle[((y * zoom + my) & M) * TILE + ((x * zoom + mx) & M)]! * cloud + laid;
        const j = i * 3, q = 1 - a;
        px[j] = px[j]! * q + r * t * a; px[j + 1] = px[j + 1]! * q + g * t * a; px[j + 2] = px[j + 2]! * q + b * t * a;
        if (a > 0.5) top[i] = id;
      }
    }
    return id;
  }

  /** Prints a coverage layer (0..255) in one ink. */
  print(cover: Uint8Array, o: InkOptions = {}): void {
    const { w, h, rgb: px, top, sheets } = this;
    const auto = !o.color || o.color === 'auto', fixed = auto ? undefined : rgb(o.color as Hex), inks = sheets.map((s) => rgb(s.ink));
    const alpha = (o.alpha ?? 1) / 255, worn = o.tooth ?? 0.8, { tooth } = tiles(), M = TILE - 1;
    const ox = this.rand.int(0, TILE - 1), oy = this.rand.int(0, TILE - 1), dx = Math.round(o.shift?.[0] ?? 0), dy = Math.round(o.shift?.[1] ?? 0);
    for (let y = Math.max(0, dy); y < Math.min(h, h + dy); y++) {
      let from = (y - dy) * w + Math.max(0, -dx);
      for (let x = Math.max(0, dx); x < Math.min(w, w + dx); x++, from++) {
        const c = cover[from]!;
        if (c === 0) continue;
        const i = y * w + x;
        if (o.only !== undefined && top[i] !== o.only) continue;
        const a = c * alpha * (1 - worn * tooth[((y + oy) & M) * TILE + ((x + ox) & M)]!);
        const ink = fixed ?? inks[top[i]!]!, j = i * 3;
        if (o.multiply) for (let k = 0; k < 3; k++) px[j + k] = px[j + k]! * (1 - a + (a * ink[k]!) / 255);
        else for (let k = 0; k < 3; k++) px[j + k] = px[j + k]! * (1 - a) + ink[k]! * a;
      }
    }
  }

  /** Draws an SVG fragment in one ink. */
  draw(svg: string, o: InkOptions = {}): void {
    this.print(raster(svg, this.w, this.h), o);
  }

  /** Coverage from a function of pixel position, for patterns that are simpler to state than to draw. */
  shade(fn: (x: number, y: number) => number): Uint8Array {
    const { w, h } = this, out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = fn(x + 0.5, y + 0.5);
      if (v > 0) out[y * w + x] = v >= 1 ? 255 : v * 255;
    }
    return out;
  }

  /** A lighter or darker neighbour of a colour, for rims, backs of sheets and faded inks. */
  tint(color: Hex, towards: Hex, amount: number): Hex {
    return blend(color, towards, amount);
  }

  /** Finished 8-bit RGB. */
  pixels(mirror = false): Uint8Array {
    const { w, h, rgb: px } = this, out = new Uint8Array(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const from = (y * w + (mirror ? w - 1 - x : x)) * 3, to = (y * w + x) * 3;
      for (let k = 0; k < 3; k++) out[to + k] = Math.max(0, Math.min(255, Math.round(px[from + k]!)));
    }
    return out;
  }
}
