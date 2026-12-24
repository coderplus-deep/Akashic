/** Akashic SAGE, the Seeded Artwork Generation Engine. Shared types. See docs/artwork.md. */

export const STYLE_IDS = [
  'archival-collage', 'engraving', 'geometric', 'mathematical', 'halftone', 'minimal', 'cartographic',
] as const;
export type StyleId = (typeof STYLE_IDS)[number];

export const FORMAT_IDS = ['square', 'portrait', 'featured', 'header', 'social'] as const;
export type FormatId = (typeof FORMAT_IDS)[number];

export type Pt = [number, number];
export type Hex = `#${string}`;

export interface Palette {
  /** Sheet of paper the design sits on. Dark in night palettes. */
  paper: Hex;
  /** Main drawing ink. */
  ink: Hex;
  /** Broad supporting colour. */
  second: Hex;
  /** Used once or twice, where the meaning is. */
  accent: Hex;
}

/** What the engine reads from an essay's frontmatter. */
export interface EssayInput {
  /** Astro's entry id, which is also the address. */
  id: string;
  title: string;
  description?: string;
  field?: string;
  tags?: string[];
  draft?: boolean;
  /** ISO date, used only to tell which essays sit next to each other in lists. */
  date?: string;
  artId?: string;
  artSeed?: number;
  artStyle?: string;
  artPalette?: string;
  cover?: string;
  coverAlt?: string;
}

/**
 * Everything needed to print one essay's artwork again. This is what the
 * manifest stores, so it holds decisions and never pixels.
 */
export interface Recipe {
  /** Generator version. A renderer must keep drawing old versions the same way. */
  v: number;
  /** The visual idea, e.g. `ledger-to-pixels`. */
  idea: string;
  /** The subject that is drawn, e.g. `bridge`. */
  motif: string;
  /** A smaller second subject, for an essay that joins two fields. */
  guest?: string;
  style: StyleId;
  /** Which arrangement within the style. */
  layout: string;
  palette: string;
  /** The kind of document printed faintly on the paper. */
  paper: string;
  /** Seeds the geometry, subject and texture streams. */
  seed: number;
  /** Prints the design left to right reversed. */
  mirror: boolean;
  /** Short plain-language reason, for the author. */
  reason: string;
}
