import type { Hex, Palette } from './types.ts';

/**
 * Named palettes: paper, ink, second, accent. Any subject may use any palette;
 * domains.ts only says which ones an idea leans towards.
 */
export const PALETTES = {
  'sage-parchment': { paper: '#EFE4CB', ink: '#293B32', second: '#A7B99C', accent: '#912F41' },
  'cobalt-proof': { paper: '#F3EEDF', ink: '#18376E', second: '#699CD3', accent: '#B4D641' },
  'solar-plate': { paper: '#F6EBCB', ink: '#24221F', second: '#F2C945', accent: '#B74B30' },
  'faded-rose': { paper: '#EDD2CB', ink: '#292849', second: '#B7ACCB', accent: '#A42B40' },
  'night-atlas': { paper: '#19283F', ink: '#F1E8CF', second: '#64889C', accent: '#E8AB43' },
  'clay-and-sky': { paper: '#F3E6D4', ink: '#3E302A', second: '#9EBBC4', accent: '#BF573D' },
  'ochre-charcoal': { paper: '#F4ECD8', ink: '#2B2826', second: '#D9A441', accent: '#A8452B' },
  'verdigris': { paper: '#F0ECDD', ink: '#17383A', second: '#7FB0A3', accent: '#D9713B' },
  'oxblood-vellum': { paper: '#EDE3CF', ink: '#3A1A1C', second: '#CDAA86', accent: '#8E1F2B' },
  'graphite-lime': { paper: '#E8E8E1', ink: '#23282C', second: '#9BA6AB', accent: '#A9CB2F' },
  'lavender-stone': { paper: '#E6E0D5', ink: '#2C2A36', second: '#ABA3C9', accent: '#C6613C' },
  'olive-press': { paper: '#EFEAD6', ink: '#2F321C', second: '#A9AE70', accent: '#B5402B' },
  'cyanotype': { paper: '#17395F', ink: '#EDF0E4', second: '#7BA6C9', accent: '#F0B64A' },
  'brick-and-paper': { paper: '#F2E8D9', ink: '#2A2220', second: '#DE9A85', accent: '#B63A2A' },
  'midnight-forest': { paper: '#18291F', ink: '#EFE7CF', second: '#6E9A7C', accent: '#E2A33B' },
  'mustard-cyan': { paper: '#F4ECD6', ink: '#1F2D3A', second: '#E3B43E', accent: '#2F8FA8' },
  'terracotta-dusk': { paper: '#F3E3D1', ink: '#39304A', second: '#DC9468', accent: '#4F759C' },
  'sepia-gold': { paper: '#EBDDBF', ink: '#3D2B1D', second: '#C89F52', accent: '#8B3A22' },
  'sea-glass': { paper: '#E7EEE6', ink: '#1C3A4A', second: '#9BC8BE', accent: '#E2613C' },
  'plum-plate': { paper: '#2D2036', ink: '#F0E4D6', second: '#8C6E95', accent: '#E9B44C' },
} satisfies Record<string, Palette>;

export type PaletteId = keyof typeof PALETTES;
export const PALETTE_IDS = Object.keys(PALETTES) as PaletteId[];
export const isPalette = (id: string): id is PaletteId => Object.hasOwn(PALETTES, id);

export type RGB = [number, number, number];
export const rgb = (hex: Hex | string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
export const toHex = (c: RGB) => ('#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')) as Hex;
export const blend = (a: Hex | string, b: Hex | string, t: number) => {
  const p = rgb(a), q = rgb(b);
  return toHex([0, 1, 2].map((i) => p[i]! + (q[i]! - p[i]!) * t) as RGB);
};

/** Relative luminance (WCAG), 0 black to 1 white. */
export function luminance(hex: Hex | string): number {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: Hex | string, b: Hex | string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export const isDark = (hex: Hex | string) => luminance(hex) < 0.17;
