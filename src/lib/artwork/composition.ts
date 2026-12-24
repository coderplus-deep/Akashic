import type { FormatId } from './types.ts';

/**
 * The shapes a design is printed in. A design is composed again for each one,
 * never stretched or cropped from another.
 */
export interface Format {
  w: number;
  h: number;
  /** Line weight. Small placements get bolder lines and coarser hatching. */
  line: number;
}

export const FORMATS: Record<FormatId, Format> = {
  square: { w: 1000, h: 1000, line: 1.7 }, // essay lists, shown from about 72 to 200 px
  portrait: { w: 1000, h: 1250, line: 1.55 }, // a 4:5 card; not used on the site yet
  featured: { w: 1600, h: 900, line: 1.4 }, // homepage feature, and article header on phones
  header: { w: 1920, h: 800, line: 1.3 }, // article header, 2.4:1
  social: { w: 1200, h: 630, line: 1.05 }, // link previews
};

/** Where things go in one format, in pixels. */
export interface Frame extends Format {
  id: FormatId;
  /** Shorter side. */
  min: number;
  /** Wider than about 3:2. */
  wide: boolean;
}

export function frame(id: FormatId, scale = 1): Frame {
  const f = FORMATS[id];
  const w = Math.round(f.w * scale), h = Math.round(f.h * scale);
  return { id, w, h, line: f.line * scale, min: Math.min(w, h), wide: w / h > 1.5 };
}

/** One value per format, with sensible stand-ins: portrait follows square, social follows featured. */
export function per<T>(f: Frame, values: { square: T; featured: T; header: T; portrait?: T; social?: T }): T {
  return values[f.id] ?? (f.id === 'portrait' ? values.square : values.featured);
}
