import { Resvg } from '@resvg/resvg-js';
import type { Pt } from './types.ts';

/**
 * Vector drawing. Designs are written as small black-on-clear SVG fragments,
 * rasterised here to coverage (0..255) and then inked by Proof. Fragments are
 * built only from numbers, so no essay text ever reaches the SVG.
 */
export const n = (v: number) => Math.round(v * 1000) / 1000;

export const path = (pts: readonly Pt[], close = false) =>
  pts.length ? `M${pts.map((p) => `${n(p[0])} ${n(p[1])}`).join('L')}${close ? 'Z' : ''}` : '';

/** A smooth curve through points (Catmull-Rom as Béziers). */
export function smooth(pts: readonly Pt[], close = false): string {
  const c = pts.length;
  if (c < 3) return path(pts, close);
  const at = (i: number) => (close ? pts[(i + c) % c]! : pts[Math.max(0, Math.min(c - 1, i))]!);
  let d = `M${n(pts[0]![0])} ${n(pts[0]![1])}`;
  for (let i = 0; i < (close ? c : c - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    d += `C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)} ${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return close ? d + 'Z' : d;
}

export const rectPath = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
export const discPath = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
/** Part of a circle from angle a to b (radians, clockwise from three o'clock). */
export function arcPath(x: number, y: number, r: number, a: number, b: number): string {
  if (Math.abs(b - a) >= Math.PI * 2 - 1e-4) return discPath(x, y, r);
  const big = Math.abs(b - a) > Math.PI ? 1 : 0, way = b > a ? 1 : 0;
  return `M${n(x + r * Math.cos(a))} ${n(y + r * Math.sin(a))}A${n(r)} ${n(r)} 0 ${big} ${way} ${n(x + r * Math.cos(b))} ${n(y + r * Math.sin(b))}`;
}
/** Four-point star, the small Akashic mark. */
export function starPath(x: number, y: number, r: number, waist = 0.16, turn = 0): string {
  const pts: Pt[] = [];
  for (let i = 0; i < 8; i++) {
    const a = turn + (i * Math.PI) / 4, q = i % 2 ? r * waist * Math.SQRT2 : r;
    pts.push([x + q * Math.cos(a), y + q * Math.sin(a)]);
  }
  return path(pts, true);
}

export const fill = (d: string, attrs = '') => `<path d="${d}" ${attrs}/>`;
export const stroke = (d: string, width: number, attrs = '') =>
  `<path d="${d}" fill="none" stroke="#000" stroke-width="${n(width)}" stroke-linecap="round" stroke-linejoin="round" ${attrs}/>`;
export const dashes = (...lengths: number[]) => `stroke-dasharray="${lengths.map(n).join(' ')}"`;
export const group = (inner: string, attrs = '') => `<g ${attrs}>${inner}</g>`;
export const at = (x: number, y: number, scale = 1, degrees = 0) => `transform="translate(${n(x)} ${n(y)}) rotate(${n(degrees)}) scale(${Math.round(scale * 1e5) / 1e5})"`;

let clips = 0;
/** Shows `inner` only inside the shape `d`. Ids are unique within the process. */
export function clipped(d: string, inner: string, rule: 'nonzero' | 'evenodd' = 'nonzero'): string {
  const id = `sage-clip-${clips++}`;
  return `<clipPath id="${id}"><path d="${d}" clip-rule="${rule}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
}

const EMPTY = /^\s*$/;
/** Rasterises a fragment to coverage. `view` picks the part of the plane to draw. */
export function raster(inner: string, w: number, h: number, view: [number, number, number, number] = [0, 0, w, h]): Uint8Array {
  const out = new Uint8Array(w * h);
  if (EMPTY.test(inner)) return out;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view.map(n).join(' ')}" preserveAspectRatio="none">${inner}</svg>`;
  const px = new Resvg(svg, { font: { loadSystemFonts: false }, shapeRendering: 2 }).render().pixels;
  for (let i = 0, j = 3; i < out.length; i++, j += 4) out[i] = px[j]!;
  return out;
}
