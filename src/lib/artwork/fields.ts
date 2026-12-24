import { z } from 'astro/zod';
import { PALETTE_IDS } from './palettes.ts';
import { STYLE_IDS } from './types.ts';

const oneOf = <const T extends readonly [string, ...string[]]>(what: string, ids: T) =>
  z.enum(ids, { error: (issue) => `"${issue.input}" is not ${what}. Choose one of: ${ids.join(', ')}.` });

/**
 * Optional art settings in an essay's frontmatter. An essay needs none of them.
 * content.config.ts adds these to the essay schema. See docs/artwork.md.
 */
export const artworkFields = {
  /** Another version of the artwork. Any whole number, 0 included, always gives the same one. */
  artSeed: z.number({ error: 'artSeed must be a whole number, such as 0 or 42.' }).int('artSeed must be a whole number, such as 0 or 42.').min(0, 'artSeed cannot be negative.').optional(),
  artStyle: oneOf('a style', STYLE_IDS).optional(),
  artPalette: oneOf('a palette', PALETTE_IDS as [string, ...string[]]).optional(),
  /** Your own image instead: a file in public/, written from there, such as /images/essays/cover.webp. */
  cover: z.string()
    .refine((p) => /^\/(?!\/)/.test(p) && !p.includes('..') && !p.includes('\\'), 'cover must be a file inside public/, written from there with a leading slash, such as /images/essays/my-cover.webp. To use an image from the web, save it into public/images/essays/ first.')
    .refine((p) => /\.(png|jpe?g|webp|avif)$/i.test(p), 'cover must be a .png, .jpg, .webp or .avif file.')
    .optional(),
  /** What the custom image shows, for readers who cannot see it. */
  coverAlt: z.string().optional(),
  /** A name for the artwork that stays the same when the file is renamed. */
  artId: z.string().regex(/^[a-z0-9][a-z0-9_-]*$/, 'artId may hold small letters, digits, hyphens and underscores, such as banking-01.').optional(),
};
