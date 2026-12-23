import type { StyleId } from '../types.ts';
import { COLLAGE_LAYOUTS, collage } from './archival.ts';
import { MAP_LAYOUTS, map } from './cartographic.ts';
import { PLATE_LAYOUTS, plate } from './engraving.ts';
import { TILE_LAYOUTS, cutTiles } from './geometric.ts';
import { SCREEN_LAYOUTS, dots } from './halftone.ts';
import { FIELD_LAYOUTS, fields } from './mathematical.ts';
import { BARE_LAYOUTS, bare } from './minimal.ts';
import type { Press } from './press.ts';

/** The seven styles. Each prints any subject, in the arrangements listed. */
export const PRESSES: Record<StyleId, { print: Press; layouts: readonly string[] }> = {
  'archival-collage': { print: collage, layouts: COLLAGE_LAYOUTS },
  engraving: { print: plate, layouts: PLATE_LAYOUTS },
  geometric: { print: cutTiles, layouts: TILE_LAYOUTS },
  mathematical: { print: fields, layouts: FIELD_LAYOUTS },
  halftone: { print: dots, layouts: SCREEN_LAYOUTS },
  minimal: { print: bare, layouts: BARE_LAYOUTS },
  cartographic: { print: map, layouts: MAP_LAYOUTS },
};

/** What a reader who cannot see the picture is told. `x` is the subject. */
export const DESCRIBE: Record<string, (x: string) => string> = {
  torn: (x) => `Collage of ${x}, drawn across the torn edge of a page.`,
  inset: (x) => `Collage of ${x}, breaking out of a framed plate.`,
  overlay: (x) => `Collage of ${x}, cut out and laid over blocks of coloured paper.`,
  diagonal: (x) => `Engraving of ${x}, cut along a diagonal and put back out of line.`,
  crop: (x) => `Close engraving of ${x}, running off the page.`,
  specimen: (x) => `Engraved plate of ${x}, with a scale beside it.`,
  section: (x) => `Drawing of ${x}, half engraved and half in plan lines.`,
  missing: (x) => `Mosaic of ${x} in cut paper tiles, one of which has come out.`,
  shift: (x) => `Poster of ${x}, sliced into strips that have slid out of line.`,
  density: (x) => `Patchwork in which ${x} repeats at smaller and smaller sizes.`,
  interference: (x) => `Fine rings crossing one another, with ${x} showing where they meet.`,
  divergence: (x) => `Fine lines flowing around ${x}, like a current around a stone.`,
  resonance: (x) => `Straight lines that start to vibrate and so draw ${x}.`,
  orbits: (x) => `Engraving of ${x}, circled by tilted orbits.`,
  resolve: (x) => `Halftone of ${x}, its dots running from coarse to fine.`,
  overprint: (x) => `Halftone of ${x}, printed twice in two inks, slightly apart.`,
  inversion: (x) => `Halftone of ${x}, changing from dark dots on light to light on dark.`,
  shadow: (x) => `Small engraving of ${x}, throwing a long shadow that breaks where the ground changes.`,
  cutout: (x) => `Engraving of ${x}, lying beside the hole it was cut from.`,
  eclipse: (x) => `Silhouette of ${x}, partly covered by a disc that turns it inside out.`,
  lone: (x) => `Rows of one small shape, ${x}, with a single one out of line.`,
  boundary: (x) => `Old map in which ${x} is an island with a broken border.`,
  routes: (x) => `Old sea chart with every route ending at ${x}.`,
  terrain: (x) => `Contour map of ${x}, split by a fault line.`,
};
