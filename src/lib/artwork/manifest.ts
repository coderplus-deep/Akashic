import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { IDEAS } from './domains.ts';
import { type Basis, type Neighbour, apply, basisOf, choose, keyOf, read } from './generator.ts';
import { isMotif } from './motifs/index.ts';
import { isPalette } from './palettes.ts';
import { ROOT } from './paths.ts';
import { sceneFor } from './scenes.ts';
import { PRESSES } from './styles/index.ts';
import type { EssayInput, Recipe } from './types.ts';
import { cleanTags } from './vocabulary.ts';

/**
 * The memory of the engine. An essay's artwork is worked out once, written here,
 * and from then on read from here, so nothing about the essay or the archive can
 * change it by accident. The file belongs in git.
 */
export const MANIFEST_FILE = 'src/data/artwork-manifest.json';

export interface Saved {
  /** How many times the author has asked for a different one. */
  roll: number;
  recipe: Recipe;
  /** What it was chosen from. */
  from: Basis;
  /** What the essay's `artSeed` or `artStyle` came to when it was first published with it, and which setting that was. */
  held?: Held;
}
export interface Held { for: string; recipe: Recipe }
export interface Manifest { version: 1; essays: Record<string, Saved> }

export const emptyManifest = (): Manifest => ({ version: 1, essays: {} });

/** The file as it is, which may hold entries that this copy of the engine cannot draw. */
export function readManifest(file = join(ROOT, MANIFEST_FILE)): Manifest {
  if (!existsSync(file)) return emptyManifest();
  let data: Manifest;
  try { data = JSON.parse(readFileSync(file, 'utf8')) as Manifest; } catch (e) {
    throw new Error(`${MANIFEST_FILE} cannot be read: ${(e as Error).message}. If git left lines such as <<<<<<< in it, keep the entries from both sides and delete those lines.`, { cause: e });
  }
  if (data?.version !== 1 || typeof data.essays !== 'object' || !data.essays) throw new Error(`${MANIFEST_FILE} cannot be read. It should hold { "version": 1, "essays": { … } }.`);
  return data;
}

export function loadManifest(file?: string): Manifest {
  const data = readManifest(file), wrong = faults(data);
  if (wrong.length) throw new Error(`${MANIFEST_FILE} has a problem. ${wrong.map((f) => f.text).join(' ')}`);
  return data;
}

/** Same choices, same text: keys are sorted, so entries never move about in git. */
export const serialise = (m: Manifest): string => `${JSON.stringify({ version: 1, essays: Object.fromEntries(Object.entries(m.essays).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) }, null, 2)}\n`;

/** Writes only when something changed. Returns whether it did. */
export function saveManifest(m: Manifest, file = join(ROOT, MANIFEST_FILE)): boolean {
  const text = serialise(m);
  if (existsSync(file) && readFileSync(file, 'utf8').replace(/\r\n/g, '\n') === text) return false;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return true;
}

/** Entries that this copy of the engine could not draw, and what to do about each. */
export function faults(m: Manifest): { key: string; text: string }[] {
  return Object.entries(m.essays).flatMap(([key, saved]) => {
    const bad = (what: string) => [{ key, text: `The entry for "${key}" ${what}. To choose again: npm run artwork -- reselect ${key}` }];
    if (!saved?.recipe || !saved.from?.ideas?.length || (saved.held && !saved.held.recipe)) return bad('is incomplete');
    for (const r of saved.held ? [saved.recipe, saved.held.recipe] : [saved.recipe]) {
      if (!Object.hasOwn(IDEAS, r.idea)) return bad(`uses an idea called "${r.idea}", which is not in domains.ts`);
      if (!isMotif(r.motif) || (r.guest !== undefined && !isMotif(r.guest))) return bad(`uses a subject called "${r.guest ?? r.motif}", which is not in the library`);
      if (!isPalette(r.palette)) return bad(`uses a palette called "${r.palette}", which is not in palettes.ts`);
      if (!Object.hasOwn(PRESSES, r.style) || !(PRESSES[r.style].layouts.includes(r.layout) || sceneFor(r.idea, r.style, r.layout))) return bad(`uses an arrangement called "${r.style}/${r.layout}", which does not exist`);
    }
    return [];
  });
}

/* ── Every essay's artwork ──────────────────────────────────────────── */

export interface Piece {
  essay: EssayInput;
  key: string;
  /** The automatic choice, whether it was read from the manifest or made just now. */
  saved: Saved;
  /** The manifest already holds it. */
  recorded: boolean;
  /** What is printed: the automatic choice with the author's settings laid over it. */
  recipe: Recipe;
  /** What `artSeed` or `artStyle` came to just now, if the manifest does not hold it yet. */
  unheld?: Held;
  /** The tags now point somewhere else than when the choice was made. The artwork stays until the author asks. */
  drifted: boolean;
}

/**
 * Which setting decides the picture, if one does. Working it out again after the
 * engine has learned new palettes or ideas could give another picture, so the
 * result is saved. `artPalette` always means the same and needs no saving.
 */
function settingOf(essay: EssayInput, { recipe }: Saved): string | undefined {
  const style = essay.artStyle && `artStyle ${essay.artStyle}`;
  if (essay.artSeed !== undefined) return [`artSeed ${essay.artSeed}`, style].filter(Boolean).join(', ');
  return essay.artStyle !== recipe.style ? style : undefined;
}

/** The author's settings laid over the saved artwork. What they came to before is used again. */
export function shownAs(essay: EssayInput, saved: Saved): Recipe {
  const { held } = saved;
  return held && held.for === settingOf(essay, saved) ? apply({ ...essay, artSeed: undefined, artStyle: undefined }, held.recipe, saved.from) : apply(essay, saved.recipe, saved.from);
}

function unheldOf(essay: EssayInput, saved: Saved): Held | undefined {
  const setting = settingOf(essay, saved);
  return setting && saved.held?.for !== setting ? { for: setting, recipe: apply({ ...essay, artPalette: undefined }, saved.recipe, saved.from) } : undefined;
}

/** Newest first, as the site lists them. */
const byDate = (a: EssayInput, b: EssayInput) => (b.date ?? '').localeCompare(a.date ?? '') || (a.id < b.id ? -1 : 1);
const byKey = (a: EssayInput, b: EssayInput) => (keyOf(a) < keyOf(b) ? -1 : 1);

/** The other pieces around an essay, with how far away each one stands. An essay with its own image does not count. */
function around(essay: EssayInput, list: readonly EssayInput[], done: ReadonlyMap<string, Piece>): Neighbour[] {
  const at = list.findIndex((e) => e.id === essay.id);
  return list.flatMap((e, i): Neighbour[] => { const p = done.get(e.id); return p && i !== at && !e.cover ? [{ recipe: p.recipe, gap: Math.abs(i - at) }] : []; });
}

/** Whether today's tags would lead to other ideas than the saved ones. Order, case, duplicates and synonyms make no difference. */
function hasDrifted(essay: EssayInput, from: Basis): boolean {
  if (cleanTags(essay.tags).join() === from.tags.join()) return false;
  const now = basisOf(read(essay));
  return now.ideas.join() !== from.ideas.join() || now.second !== from.second;
}

/**
 * Gives every essay its artwork: the saved one where there is one, a new one
 * where there is not. New ones are made in the order of their names and see
 * everything already chosen, so the same files always give the same result.
 * Drafts come last and are never seen by published essays.
 */
export function settle(essays: readonly EssayInput[], manifest: Manifest): Piece[] {
  const all = [...essays].sort(byDate), open = all.filter((e) => !e.draft), done = new Map<string, Piece>();
  const has = (e: EssayInput) => Object.hasOwn(manifest.essays, keyOf(e));
  const add = (essay: EssayInput, list: readonly EssayInput[]) => {
    const key = keyOf(essay), recorded = has(essay);
    const saved: Saved = recorded ? manifest.essays[key]! : fresh(essay, around(essay, list, done));
    const unheld = unheldOf(essay, saved);
    done.set(essay.id, { essay, key, saved, recorded, recipe: shownAs(essay, saved), ...(unheld ? { unheld } : {}), drifted: recorded && hasDrifted(essay, saved.from) });
  };
  for (const list of [open, all]) {
    const rest = list.filter((e) => !done.has(e.id));
    rest.filter(has).forEach((e) => add(e, list));
    rest.filter((e) => !has(e)).sort(byKey).forEach((e) => add(e, list));
  }
  return all.map((e) => done.get(e.id)!);
}

function fresh(essay: EssayInput, others: readonly Neighbour[], roll = 0, kept?: Basis): Saved {
  const { recipe, from } = choose(essay, others, roll, kept);
  return { roll, recipe, from };
}

/** The manifest with the artwork of published essays added to it. Drafts keep following their tags until they are published. */
export function record(manifest: Manifest, pieces: readonly Piece[], wanted: (p: Piece) => boolean = () => true): { manifest: Manifest; added: Piece[] } {
  const added = pieces.filter((p) => (!p.recorded || p.unheld) && !p.essay.draft && wanted(p));
  return { added, manifest: added.length ? put(manifest, Object.fromEntries(added.map((p) => [p.key, p.unheld ? { ...p.saved, held: p.unheld } : p.saved]))) : manifest };
}
const put = (m: Manifest, more: Record<string, Saved>): Manifest => ({ version: 1, essays: { ...m.essays, ...more } });

/* ── What an author can ask for ─────────────────────────────────────── */

/**
 * A new choice for one essay. `reroll` keeps the ideas it was chosen from and
 * asks for a different picture. `reselect` reads the tags again, as if the essay
 * were new.
 */
export function renew(how: 'reroll' | 'reselect', target: Piece, pieces: readonly Piece[]): Saved {
  const { essay, saved } = target, list = pieces.map((p) => p.essay).filter((e) => !e.draft || e === essay), others = around(essay, list, new Map(pieces.map((p) => [p.essay.id, p])));
  if (how === 'reselect') {
    const again = fresh(essay, others);
    // Nothing new to choose: leave the entry, and what it holds, as it is.
    return JSON.stringify([again.recipe, again.from]) === JSON.stringify([saved.recipe, saved.from]) ? saved : again;
  }
  return fresh(essay, [...others, { recipe: saved.recipe, gap: 0 }], saved.roll + 1, saved.from);
}
export const replace = (manifest: Manifest, key: string, saved: Saved): Manifest => put(manifest, { [key]: saved });

/** Moves saved artwork to an essay's new name. The old name stays with it, because its seeds grow from there. */
export function rename(manifest: Manifest, from: string, to: string): Manifest {
  const { [from]: moved, ...rest } = manifest.essays;
  if (!moved) throw new Error(`There is no saved artwork called "${from}".`);
  return { version: 1, essays: { ...rest, [to]: { ...moved, from: { ...moved.from, name: moved.from.name ?? from } } } };
}

/** Saved artwork that no essay uses, usually because a file was renamed or deleted. */
export const unused = (manifest: Manifest, essays: readonly EssayInput[]): string[] => { const used = new Set(essays.map(keyOf)); return Object.keys(manifest.essays).filter((k) => !used.has(k)).sort(); };

/** Saved artwork that probably belongs to a new essay whose file was renamed: nothing else uses it, and the tags are the same. */
export function formerName(piece: Piece, manifest: Manifest, essays: readonly EssayInput[]): string | undefined {
  const tags = cleanTags(piece.essay.tags).join(), alike = tags ? unused(manifest, essays).filter((k) => manifest.essays[k]!.from.tags.join() === tags) : [];
  return alike.length === 1 ? alike[0] : undefined;
}
