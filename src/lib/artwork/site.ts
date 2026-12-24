import { type Essay, getEssays } from '../essays';
import { FORMATS } from './composition.ts';
import { clashes, essayInput } from './catalogue.ts';
import { coverFile } from './cover.ts';
import { describe } from './generator.ts';
import { type Slot, type Source, SITE_FORMATS, heightOf, pathOf, slotsOf } from './images.ts';
import { type Manifest, type Piece, emptyManifest, faults, settle } from './manifest.ts';
import { PALETTES, type PaletteId } from './palettes.ts';
import { prepare } from './pool.ts';
import type { FormatId } from './types.ts';

/** What the pages use. Everything here runs while the site is being built, and none of it reaches a reader's browser. */

export const inputOf = (essay: Essay) => essayInput(essay.id, essay.data);
/** The saved choices. Looked up rather than imported, because before the first essay there is no such file. */
const saved = Object.values(import.meta.glob<Manifest>('../../data/artwork-manifest.json', { eager: true, import: 'default' }))[0] ?? emptyManifest();

let plan: { key: string; pieces: Map<string, Piece> } | undefined;
/** The artwork of every essay on the site, by essay id. */
export async function pieces(): Promise<Map<string, Piece>> {
  const essays = (await getEssays()).map(inputOf);
  // The dev server asks again on every page. Work it out only when an essay or a saved choice has changed.
  const key = JSON.stringify([essays, saved]);
  if (plan?.key === key) return plan.pieces;
  const wrong = [...faults(saved).map((f) => f.text), ...clashes(essays)];
  if (wrong.length) throw new Error(`Akashic SAGE cannot choose artwork. ${wrong.join(' ')}`);
  const made = new Map(settle(essays, saved).map((p) => [p.essay.id, p]));
  plan = { key, pieces: made };
  // While Astro writes the pages, the other processor cores can already be printing.
  if (import.meta.env.PROD) for (const p of made.values()) for (const f of SITE_FORMATS) prepare(sourceOf(p), f).catch(() => {});
  return made;
}

export async function pieceOf(essay: Essay): Promise<Piece> {
  const piece = (await pieces()).get(essay.id);
  if (!piece) throw new Error(`Akashic SAGE has no artwork for "${essay.id}".`);
  return piece;
}

/** An author's own image comes before anything the engine chose. */
export function sourceOf({ essay, recipe }: Piece): Source {
  if (!essay.cover) return { recipe };
  try { coverFile(essay.cover); return { cover: essay.cover }; } catch (e) {
    // While writing, a missing image is a note in the terminal. In a build it stops the build.
    if (import.meta.env.PROD) throw new Error(`${essay.id}: ${(e as Error).message}`, { cause: e });
    console.warn(`[sage] ${essay.id}: ${(e as Error).message} Showing the generated artwork for now.`);
    return { recipe };
  }
}

/* ── Files ──────────────────────────────────────────────────────────── */

export interface ArtworkFile { path: string; source: Source; slot: Slot }
/** Every image file the site links to. */
export async function files(): Promise<ArtworkFile[]> {
  return [...(await pieces()).values()].flatMap((p) => { const source = sourceOf(p); return SITE_FORMATS.flatMap((f) => slotsOf(f).map((slot) => ({ path: pathOf(p.key, source, slot), source, slot }))); });
}

const link = (p: Piece, source: Source, slot: Slot) => `/artwork/${pathOf(p.key, source, slot)}`;

export interface Print { avif: string; webp: string; width: number; height: number }
/** The files of one placement, ready for a `<picture>`. */
export function printOf(piece: Piece, format: FormatId): Print {
  const source = sourceOf(piece), slots = slotsOf(format), plain = slots.find((s) => s.type === 'webp')!;
  return { avif: slots.filter((s) => s.type === 'avif').map((s) => `${link(piece, source, s)} ${s.width}w`).join(', '), webp: link(piece, source, plain), width: plain.width, height: heightOf(plain) };
}
/** The link preview: 1200 × 630, as a JPG that every app can read. */
export function socialOf(piece: Piece): { path: string; width: number; height: number; alt: string } {
  return { path: link(piece, sourceOf(piece), slotsOf('social')[0]!), width: FORMATS.social.w, height: FORMATS.social.h, alt: altOf(piece) };
}

export const altOf = (p: Piece): string => (p.essay.cover ? (p.essay.coverAlt ?? '') : describe(p.recipe));
/** Colours that stand in for the picture until it has loaded. */
export const groundOf = (p: Piece): { paper: string; ink: string } => (p.essay.cover ? { paper: 'var(--surface)', ink: 'var(--fg)' } : PALETTES[p.recipe.palette as PaletteId]);
