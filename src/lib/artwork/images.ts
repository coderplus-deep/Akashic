import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp, { type Sharp } from 'sharp';
import { FORMATS } from './composition.ts';
import { coverDigest, fitCover } from './cover.ts';
import { type Picture, draw } from './generator.ts';
import { ROOT } from './paths.ts';
import type { FormatId, Recipe } from './types.ts';

/**
 * Turns recipes into image files: which sizes exist, what they are called, how
 * they are compressed, and where finished ones are kept so that nothing is ever
 * drawn twice.
 */

/** What to print: a recipe, or an author's own image. */
export type Source = { recipe: Recipe; cover?: undefined } | { cover: string; recipe?: undefined };

export type FileType = 'avif' | 'webp' | 'jpg';
export interface Slot { format: FormatId; width: number; type: FileType }

/** Sizes made for each placement. One WebP covers browsers that cannot read AVIF. */
const SIZES: Partial<Record<FormatId, { avif: number[]; webp: number }>> = {
  square: { avif: [160, 320, 480], webp: 320 },
  featured: { avif: [640, 960, 1280, 1600], webp: 1280 },
  header: { avif: [1024, 1536, 1920], webp: 1536 },
};
/** The formats the site uses. `portrait` is ready in the engine for a 4:5 card, and nothing on the site shows one yet. */
export const SITE_FORMATS: readonly FormatId[] = ['square', 'featured', 'header', 'social'];

export function slotsOf(format: FormatId): Slot[] {
  const sizes = SIZES[format];
  // Link previews are read by many programs, so they get the plainest file there is.
  if (!sizes) return [{ format, width: FORMATS[format].w, type: 'jpg' }];
  return [...sizes.avif.map((width): Slot => ({ format, width, type: 'avif' })), { format, width: sizes.webp, type: 'webp' }];
}
export const heightOf = ({ format, width }: Pick<Slot, 'format' | 'width'>) => Math.round((width * FORMATS[format].h) / FORMATS[format].w);

const encode: Record<FileType, (s: Sharp) => Sharp> = {
  avif: (s) => s.avif({ quality: 56, effort: 1 }),
  webp: (s) => s.webp({ quality: 76, effort: 5 }),
  jpg: (s) => s.jpeg({ quality: 82, mozjpeg: true }),
};
export const mime = (type: FileType) => (type === 'jpg' ? 'image/jpeg' : `image/${type}`);

/* ── Names ──────────────────────────────────────────────────────────── */

const HERE = join(ROOT, 'src/lib/artwork');
/** Files that decide how a recipe looks. */
const DRAWING = ['composition.ts', 'cover.ts', 'generator.ts', 'images.ts', 'motifs', 'palettes.ts', 'primitives.ts', 'relief.ts', 'scenes.ts', 'seed.ts', 'styles', 'svg.ts', 'textures.ts'];
/** A fingerprint of the drawing code. It is part of every file's name, so an old picture can never stand in for a new one. */
export const ENGINE = (() => {
  const hash = createHash('sha256'), add = (path: string) => {
    if (statSync(path).isDirectory()) readdirSync(path).sort().forEach((f) => add(join(path, f)));
    else hash.update(readFileSync(path, 'utf8').replace(/\r\n/g, '\n'));
  };
  DRAWING.forEach((f) => add(join(HERE, f)));
  return hash.digest('hex').slice(0, 12);
})();

/** The part of a recipe that shows. The reason is only a note to the author. */
const visible = (s: Source) => (s.recipe ? [s.recipe.v, s.recipe.idea, s.recipe.motif, s.recipe.guest ?? '', s.recipe.style, s.recipe.layout, s.recipe.palette, s.recipe.paper, s.recipe.seed, s.recipe.mirror] : [s.cover, coverDigest(s.cover)]);
export const nameOf = (source: Source, slot: Slot): string => createHash('sha256').update(JSON.stringify([ENGINE, visible(source), slot.format, slot.width, slot.type])).digest('hex').slice(0, 12);

/** Address of one file, such as `banking/square-320.1f0c….avif`. It changes only when the picture does. */
export const pathOf = (key: string, source: Source, slot: Slot): string => `${key}/${slot.format}-${slot.width}.${nameOf(source, slot)}.${slot.type}`;

/* ── Printing ───────────────────────────────────────────────────────── */

/** Finished files wait here between runs. Safe to delete: everything in it can be drawn again. */
export const CACHE = join(ROOT, 'node_modules/.astro/artwork');
const cached = (source: Source, slot: Slot) => join(CACHE, `${nameOf(source, slot)}.${slot.type}`);

const compose = (source: Source, format: FormatId): Picture | Promise<Picture> => (source.recipe ? draw(source.recipe, format) : fitCover(source.cover, format));

export const isPrinted = (source: Source, format: FormatId) => slotsOf(format).every((slot) => existsSync(cached(source, slot)));

/** Draws a source in one format and stores every size of it. */
export async function print(source: Source, format: FormatId): Promise<void> {
  const slots = slotsOf(format).filter((slot) => !existsSync(cached(source, slot)));
  if (!slots.length) return;
  const { width, height, pixels } = await compose(source, format);
  await mkdir(CACHE, { recursive: true });
  for (const slot of slots) {
    const whole = sharp(pixels, { raw: { width, height, channels: 3 } }), sized = slot.width === width ? whole : whole.resize(slot.width, heightOf(slot), { kernel: 'lanczos3' });
    // Write aside and move into place, so that nobody reads half a file.
    const file = cached(source, slot), draft = `${file}.${randomUUID()}`;
    await writeFile(draft, await encode[slot.type](sized).toBuffer());
    await rename(draft, file);
  }
}

/** A quick, small drawing to look at while choosing. Nothing is kept. */
export async function sketch(recipe: Recipe, format: FormatId, width: number): Promise<Uint8Array> {
  const s = draw(recipe, format, Math.min(1, (width * 1.25) / FORMATS[format].w));
  return sharp(s.pixels, { raw: { width: s.width, height: s.height, channels: 3 } }).resize(width, heightOf({ format, width })).webp({ quality: 80 }).toBuffer();
}

/** One finished file, if it has been printed. */
export async function stored(source: Source, slot: Slot): Promise<Buffer | undefined> {
  const file = cached(source, slot);
  try {
    const bytes = await readFile(file), now = new Date();
    // Note that it is still wanted. See `tidy`.
    utimes(file, now, now).catch(() => {});
    return bytes;
  } catch { return undefined; }
}

const MONTH = 30 * 24 * 3600 * 1000;
/** Clears out files that nothing has asked for in a month. */
export async function tidy(): Promise<void> {
  for (const f of await readdir(CACHE).catch(() => [])) {
    const file = join(CACHE, f), age = Date.now() - (await stat(file).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs;
    if (age > MONTH) await rm(file, { force: true });
  }
}
