import type { APIRoute } from 'astro';
import { mime, type Source, slotsOf } from '../images.ts';
import { faults } from '../manifest.ts';
import { image, preview } from '../pool.ts';
import { type FormatId, FORMAT_IDS, type Recipe } from '../types.ts';

/** Pictures for the private /sage page: any recipe, whether or not an essay uses it. Runs only under `npm run dev`. */
export const prerender = false;

const isDrawable = (recipe: Recipe) => !faults({ version: 1, essays: { it: { roll: 0, recipe, from: { tags: [], basis: 'nothing', subject: 'science', ideas: [recipe.idea] } } } }).length;
const show = (bytes: Uint8Array, type: string) => new Response(new Uint8Array(bytes), { headers: { 'Content-Type': type, 'Cache-Control': 'max-age=3600' } });

export const GET: APIRoute = async ({ url }) => {
  const ask = url.searchParams, format = ask.get('format') as FormatId, width = Math.min(1920, Math.max(80, Number(ask.get('width')) || 320));
  let source: Source | undefined;
  try { source = JSON.parse(ask.get('of') ?? '') as Source; } catch { /* answered below */ }
  if (!source || !FORMAT_IDS.includes(format) || (source.recipe && !isDrawable(source.recipe))) return new Response('No such picture', { status: 400 });
  // The page's own pictures are the real files. The many alternatives are quick, smaller drawings of the same recipe.
  if (source.recipe && ask.has('quick')) return show(await preview(source.recipe, format, width), 'image/webp');
  const files = slotsOf(format).filter((s) => s.type !== 'webp'), slot = files.find((s) => s.width >= width) ?? files.at(-1)!;
  return show(await image(source, slot), mime(slot.type));
};
