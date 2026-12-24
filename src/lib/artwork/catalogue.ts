import { parseFrontmatter } from '@astrojs/markdown-remark';
import { z } from 'astro/zod';
import { slug } from 'github-slugger';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { FIELD_KEYS } from '../../consts.ts';
import { coverFile } from './cover.ts';
import { artworkFields } from './fields.ts';
import { keyOf } from './generator.ts';
import { ROOT } from './paths.ts';
import type { EssayInput } from './types.ts';

/**
 * The essays as the command line and the build hooks see them: read from disk,
 * without Astro. Names are made the way Astro's glob loader makes them, and
 * tests/artwork checks that the two agree.
 */
export const ESSAYS = 'src/content/essays';

/** What the engine needs from an entry's frontmatter. Also used for Astro's own entries. */
export function essayInput(id: string, data: Record<string, unknown>): EssayInput {
  const day = data.pubDate instanceof Date ? data.pubDate : new Date(String(data.pubDate ?? '')), art: Partial<EssayInput> = {};
  for (const k of Object.keys(artworkFields) as (keyof typeof artworkFields)[]) if (data[k] !== undefined && data[k] !== null) Object.assign(art, { [k]: data[k] });
  return {
    id, title: String(data.title ?? id), description: String(data.description ?? ''), draft: data.draft === true,
    ...(typeof data.field === 'string' ? { field: data.field } : {}),
    tags: Array.isArray(data.tags) || typeof data.tags === 'string' ? (data.tags as string[]) : [],
    ...(Number.isNaN(day.valueOf()) ? {} : { date: day.toISOString().slice(0, 10) }), ...art,
  };
}

/** Astro's name for a file: folders and file name without the ending, each made safe for an address. */
export function entryId(file: string, folder: string, data: Record<string, unknown> = {}): string {
  if (data.slug) return String(data.slug);
  const path = relative(folder, file);
  return path.slice(0, -extname(path).length).split(sep).map((part) => slug(part)).join('/').replace(/\/index$/, '');
}

export interface Catalogue {
  essays: EssayInput[];
  /** By essay id, for editing. */
  files: Map<string, string>;
  /** Written for the author. `file` is what to open. */
  problems: { file: string; text: string }[];
}

/** The parts every essay must have before Astro will show it. */
const isReady = (data: Record<string, unknown> | undefined) =>
  typeof data?.title === 'string' && typeof data.description === 'string' && (FIELD_KEYS as readonly unknown[]).includes(data.field) && !Number.isNaN(new Date(data.pubDate as string).valueOf());

const settings = z.object(artworkFields);
export function readEssays(folder = join(ROOT, ESSAYS)): Catalogue {
  const essays: EssayInput[] = [], files = new Map<string, string>(), problems: Catalogue['problems'] = [];
  // Git keeps no empty folders, so before the first essay there may be none.
  const found = (existsSync(folder) ? readdirSync(folder, { recursive: true, encoding: 'utf8' }) : []).filter((f) => /\.mdx?$/.test(f) && !f.split(sep).some((part) => part.startsWith('.'))).sort();
  for (const name of found) {
    const file = join(folder, name), shown = relative(ROOT, file);
    let data: Record<string, unknown>;
    // An essay that is still being typed is Astro's to report. Until Astro can read it, it has no artwork.
    try { data = parseFrontmatter(readFileSync(file, 'utf8')).frontmatter; } catch { continue; }
    if (!isReady(data)) continue;
    const checked = settings.safeParse(data), sound = { ...data };
    for (const issue of checked.error?.issues ?? []) { problems.push({ file: shown, text: `${issue.path.join('.')}: ${issue.message}` }); delete sound[String(issue.path[0])]; }
    const essay = essayInput(entryId(file, folder, data), sound);
    if (essay.cover) { try { coverFile(essay.cover); } catch (e) { problems.push({ file: shown, text: (e as Error).message }); delete essay.cover; } }
    essays.push(essay); files.set(essay.id, file);
  }
  for (const text of clashes(essays)) problems.push({ file: ESSAYS, text });
  return { essays, files, problems };
}

/** Essays that would share one piece of artwork by accident. */
export function clashes(essays: readonly EssayInput[]): string[] {
  const seen = new Map<string, EssayInput[]>();
  for (const e of essays) seen.set(keyOf(e), [...(seen.get(keyOf(e)) ?? []), e]);
  return [...seen].filter(([, list]) => list.length > 1).map(([key, list]) => `${list.map((e) => `"${e.id}"`).join(' and ')} both use the artwork name "${key}". Give one of them a different artId.`);
}
