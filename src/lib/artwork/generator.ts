import { frame } from './composition.ts';
import { FIELD_NAMES, IDEAS, type Idea, NEUTRAL, SUBJECTS, type Subject } from './domains.ts';
import { motifOf } from './motifs/index.ts';
import { PALETTES, PALETTE_IDS, type PaletteId } from './palettes.ts';
import { Proof } from './primitives.ts';
import { type Arrangement, PAIRED, SCENES, arrangements, sceneFor } from './scenes.ts';
import { type Rand, hash32, stream } from './seed.ts';
import { DESCRIBE, PRESSES } from './styles/index.ts';
import type { Paperwork } from './styles/press.ts';
import type { EssayInput, FormatId, Recipe, StyleId } from './types.ts';
import { cleanTags, meanings, normalise } from './vocabulary.ts';

/** Raise this only together with a renderer that still draws the older versions the way they were. */
export const GENERATOR_VERSION = 1;

/** The name an essay's artwork is filed under. It outlives edits, and `artId` lets it outlive a rename. */
export const keyOf = (essay: Pick<EssayInput, 'id' | 'artId'>) => essay.artId ?? essay.id;

/* ── Reading ────────────────────────────────────────────────────────── */

export interface Candidate {
  idea: string;
  score: number;
  /** Matched by a combination of meanings, which outranks any single one. */
  combined: boolean;
  /** Meanings that matched, from the tags only. */
  hits: string[];
  /** What was matched, in words. */
  why: string[];
}
export interface Reading {
  tags: string[];
  /** Tags that nothing in domains.ts recognises. */
  unknown: string[];
  subject: Subject;
  /** What the choice rests on. */
  basis: 'tags' | 'field' | 'words' | 'nothing';
  /** Ideas that fit, best first. */
  candidates: Candidate[];
  /** The idea behind a second subject, when the tags join two. */
  second?: string;
}

export function subjectOf(field: string | undefined): Subject | undefined {
  const name = normalise(field ?? '');
  return Object.hasOwn(SUBJECTS, name) ? (name as Subject) : Object.hasOwn(FIELD_NAMES, name) ? FIELD_NAMES[name] : undefined;
}

/** Reads an essay's metadata and ranks the ideas that fit it. No service is asked: it is a scored lookup. */
export function read(essay: EssayInput): Reading {
  const tags = cleanTags(essay.tags), byTag = new Map(tags.map((t) => [t, meanings(t)] as const)), field = subjectOf(essay.field), key = keyOf(essay);
  const tagged = new Set([...byTag.values()].flat()), titled = new Set(meanings(essay.title)), described = new Set(meanings(essay.description ?? ''));
  const unknown = tags.filter((t) => !byTag.get(t)!.length);
  const all = Object.entries(IDEAS).filter(([id]) => id !== NEUTRAL).map(([idea, i]) => {
    const hits = i.from.filter((c) => tagged.has(c)), inTitle = i.from.filter((c) => titled.has(c)), inText = i.from.filter((c) => described.has(c)), fits = !!field && i.fields.includes(field), why: string[] = [];
    for (const t of tags) if (byTag.get(t)!.some((c) => hits.includes(c))) why.push(`tag "${t}"`);
    if (inTitle.length) why.push('title');
    if (inText.length) why.push('description');
    if (fits) why.push(`field "${essay.field}"`);
    // How near the front of the idea's list its best match stands, for breaking ties.
    const first = (list: string[]) => (list.length ? i.from.indexOf(list[0]!) : 9);
    return {
      idea, i, hits, why, fits, words: inTitle.length + inText.length, combined: (i.together ?? []).some((set) => set.every((c) => tagged.has(c))),
      score: 5 * hits.length + (fits ? 3 : 0) + (inTitle.length ? 2 : 0) + (inText.length ? 1 : 0),
      near: hits.length ? first(hits) : inTitle.length ? first(inTitle) : first(inText), toss: hash32(`${key}|${idea}`),
    };
  });
  const byRank = (a: (typeof all)[number], b: (typeof all)[number]) => Number(b.combined) - Number(a.combined) || b.score - a.score || a.near - b.near || a.toss - b.toss;
  let basis: Reading['basis'] = 'tags', fit = all.filter((c) => c.hits.length).sort(byRank);
  if (!fit.length) {
    // Without a tag to go on: the field, refined by the title and description. Then those alone.
    basis = field ? 'field' : 'words';
    fit = all.filter((c) => (field ? c.fits && (c.words > 0 || (c.i.general && c.i.fields[0] === field)) : c.words > 0)).sort(byRank);
    if (field && !fit.length) fit = all.filter((c) => c.fits && c.i.general).sort(byRank);
  }
  const candidates = fit.map(({ idea, score, combined, hits, why }): Candidate => ({ idea, score, combined, hits, why })), top = fit[0];
  if (!top) return { tags, unknown, subject: field ?? 'science', basis: 'nothing', candidates: [{ idea: NEUTRAL, score: 0, combined: false, hits: [], why: ['nothing recognised'] }] };
  const subject = field && top.i.fields.includes(field) ? field : top.i.fields[0]!;
  // A tag the leading idea does not use may bring a second subject with it.
  const left = new Set([...tagged].filter((c) => !top.i.from.includes(c) && !(top.i.together ?? []).flat().includes(c)));
  const second = basis === 'tags' ? fit.find((c) => c.i.motif !== top.i.motif && c.i.fields[0] !== top.i.fields[0] && c.i.from.some((x) => left.has(x)))?.idea : undefined;
  return { tags, unknown, subject, basis, candidates, ...(second ? { second } : {}) };
}

/* ── Choosing ───────────────────────────────────────────────────────── */

/** Another essay's artwork, and how many places away it stands in the list. */
export interface Neighbour { recipe: Recipe; gap: number }

/** What a choice was made from. Kept with the recipe, so a later `artSeed` varies the same ideas whatever the tags say by then. */
export interface Basis {
  tags: string[];
  basis: Reading['basis'];
  subject: Subject;
  ideas: string[];
  second?: string;
  /** The essay's name when the choice was made, if it has been renamed since. Seeds grow from it, so each `artSeed` still gives the picture it always gave. */
  name?: string;
}
/** What every seed of an essay grows from. */
const rootOf = (essay: EssayInput, from: Basis) => from.name ?? keyOf(essay);

const ideaOf = (id: string): Idea => IDEAS[id] ?? IDEAS[NEUTRAL]!;

/** The ideas a seed may choose between: the best one, and any that fit about as well. */
export function basisOf(reading: Reading): Basis {
  const top = reading.candidates[0]!, close = reading.candidates.filter((c) => c.combined === top.combined && c.score >= top.score - 3).slice(0, 4);
  return { tags: reading.tags, basis: reading.basis, subject: reading.subject, ideas: close.map((c) => c.idea), ...(reading.second ? { second: reading.second } : {}) };
}

interface Option { at: Arrangement; weight: number; cost: number }
function options(idea: string, paired: boolean, style?: string): Option[] {
  const { lean, motif } = ideaOf(idea), rest = arrangements(motif).filter((a) => !lean.includes(a));
  const all = [
    ...lean.map((at, k): Option => ({ at, weight: [6, 4, 3, 2.2][k] ?? 1.5, cost: 0.4 * k })),
    ...rest.map((at): Option => ({ at, weight: 0.3, cost: 1.7 })),
  ].map((o) => (paired && PAIRED.includes(o.at) ? { ...o, weight: o.weight * 4 + 3, cost: 0 } : o));
  return style ? all.filter((o) => o.at.startsWith(`${style}/`)) : all;
}

function colours(idea: Idea, subject: Subject): { id: PaletteId; weight: number; cost: number }[] {
  const own = idea.palettes ?? SUBJECTS[idea.fields.includes(subject) ? subject : idea.fields[0]!].palettes;
  return [...own.map((id, k) => ({ id, weight: [4, 3, 2.4, 1.6, 1.2][k] ?? 1, cost: 0.25 * k })), ...PALETTE_IDS.filter((id) => !own.includes(id)).map((id) => ({ id, weight: 0.12, cost: 1.5 }))];
}

/** One proposal. `lead` takes the picture composed for the idea, where there is one. */
function propose(from: Basis, take: string, n: number, lead: boolean, style?: string): { recipe: Omit<Recipe, 'reason'>; cost: number } {
  const seat = (name: string): Rand => stream(`akashic:v${GENERATOR_VERSION}|${take}|${name}${n ? `|${n}` : ''}`);
  const rank = lead || !n ? 0 : from.ideas.indexOf(seat('concept').weighted(from.ideas, (i) => [6, 2, 1.2, 0.8][from.ideas.indexOf(i)] ?? 0.5));
  const id = from.ideas[rank] ?? NEUTRAL, idea = ideaOf(id), guest = from.second && from.second !== id ? ideaOf(from.second).motif : undefined, scene = lead && !style && SCENES[id]?.[0];
  const list = options(id, !!guest && guest !== idea.motif, style), option = scene ? list[0]! : seat('layout').weighted(list, (o) => o.weight), palettes = colours(idea, from.subject), palette = scene ? palettes[0]! : seat('palette').weighted(palettes, (c) => c.weight);
  const [family, layout] = option.at.split('/') as [StyleId, string];
  return {
    // A picture composed for the idea says the most, so it gives way only to a close neighbour that looks alike.
    cost: rank * 1.4 + option.cost + palette.cost - (scene ? 1.2 : 0),
    recipe: {
      v: GENERATOR_VERSION, idea: id, motif: idea.motif, ...(guest && guest !== idea.motif && PAIRED.includes(option.at) ? { guest } : {}), style: family, layout, palette: palette.id,
      paper: SUBJECTS[idea.fields.includes(from.subject) ? from.subject : idea.fields[0]!].paper,
      seed: hash32(`akashic:v${GENERATOR_VERSION}|${take}`), mirror: !scene && !idea.fixed && !sceneFor(id, family, layout) && seat('mirror').chance(0.5),
    },
  };
}

/** How much a proposal would look like the pieces already around it. */
function likeness(r: Omit<Recipe, 'reason'>, others: readonly Neighbour[]): number {
  let sum = 0;
  for (const { recipe: o, gap } of others) {
    const near = gap <= 1 ? 1 : gap === 2 ? 0.65 : gap <= 4 ? 0.35 : gap <= 8 ? 0.15 : 0.04;
    if (o.motif === r.motif) sum += 6 * near + 0.8;
    if (o.style === r.style) sum += 2.3 * near + (o.layout === r.layout ? 2 * near + 0.2 + (o.motif === r.motif ? 5 : 0) : 0);
    if (o.palette === r.palette) sum += 2.6 * near;
  }
  return sum;
}

const TRIES = 40;
/**
 * Works out an essay's artwork from its metadata. With neighbours, it tries a
 * fixed number of alternatives and keeps the one that repeats them least.
 * `roll` asks for a different one than last time, and `kept` holds it to the
 * ideas of an earlier choice instead of reading the tags again.
 */
export function choose(essay: EssayInput, others: readonly Neighbour[] = [], roll = 0, kept?: Basis): { recipe: Recipe; from: Basis; reading: Reading } {
  const reading = read(kept ? { ...essay, tags: kept.tags } : essay), from = kept ?? basisOf(reading), take = `${rootOf(essay, from)}|${roll ? `roll-${roll}` : 'auto'}`;
  let best = propose(from, take, 0, !roll), least = best.cost + likeness(best.recipe, others);
  for (let n = 1; n < TRIES && least > 0.9; n++) {
    const next = propose(from, take, n, false), cost = next.cost + likeness(next.recipe, others) + 0.01 * n;
    if (cost < least - 1e-9) { best = next; least = cost; }
  }
  return { recipe: { ...best.recipe, reason: explain(best.recipe.idea, reading) }, from, reading };
}

export function explain(idea: string, reading: Reading): string {
  const c = reading.candidates.find((x) => x.idea === idea);
  return `${ideaOf(idea).phrase} (${c?.why.join(', ') || 'no signal'})`;
}

/* ── Author settings ────────────────────────────────────────────────── */

/**
 * Lays an author's art settings over the saved choice, changing only what was
 * asked for. Take them away again and the saved choice is back.
 */
export function apply(essay: EssayInput, saved: Recipe, from: Basis): Recipe {
  let out: Recipe = { ...saved };
  if (essay.artSeed !== undefined) {
    const { recipe } = propose(from, `${rootOf(essay, from)}|${essay.artSeed}`, 0, false, essay.artStyle);
    out = { ...recipe, reason: `${ideaOf(recipe.idea).phrase} (artSeed ${essay.artSeed})` };
  } else if (essay.artStyle && essay.artStyle !== out.style) {
    const list = options(out.idea, false, essay.artStyle), at = list[0]!.cost < 1.7 ? list[0]!.at : stream(`akashic:v${out.v}|${out.seed}|layout|${essay.artStyle}`).pick(list).at;
    // A second subject belongs to the arrangement it was chosen for.
    delete out.guest;
    out = { ...out, style: essay.artStyle as StyleId, layout: at.split('/')[1]!, reason: `${out.reason}, artStyle` };
  }
  if (essay.artPalette) out = { ...out, palette: essay.artPalette };
  return out;
}

/* ── Drawing ────────────────────────────────────────────────────────── */

export interface Picture { width: number; height: number; pixels: Uint8Array }

/**
 * One renderer per generator version. To change how saved artwork looks, add a
 * new version beside the old one and raise GENERATOR_VERSION: a recipe is always
 * drawn by the version that made it. tests/artwork checks that version 1 holds.
 */
const RENDERERS: Record<number, (recipe: Recipe, format: FormatId, scale: number) => Picture> = { 1: drawFirst };

/** Draws a recipe in one format. The same recipe gives the same pixels every time. */
export function draw(recipe: Recipe, format: FormatId, scale = 1): Picture {
  const render = RENDERERS[recipe.v];
  if (!render) throw new Error(`This artwork was made by version ${recipe.v} of Akashic SAGE, and this copy only draws versions ${Object.keys(RENDERERS).join(', ')}.`);
  return render(recipe, format, scale);
}

function drawFirst(recipe: Recipe, format: FormatId, scale: number): Picture {
  const key = `akashic:v${recipe.v}|${recipe.seed}`, f = frame(format, scale);
  const p = new Proof(f, PALETTES[recipe.palette as PaletteId], stream(`${key}|texture`)), r = stream(`${key}|geometry`), scene = sceneFor(recipe.idea, recipe.style, recipe.layout);
  if (scene) scene.draw(p, r, recipe.layout);
  else {
    const motif = motifOf(recipe.motif);
    PRESSES[recipe.style].print({
      p, r, layout: recipe.layout, subject: motif.make(stream(`${key}|motif`)), fills: motif.fills ?? { 1: 'second', 2: 'accent' }, paperwork: recipe.paper as Paperwork,
      ...(recipe.guest ? { guest: motifOf(recipe.guest).make(stream(`${key}|guest`)) } : {}),
    });
  }
  return { width: p.w, height: p.h, pixels: p.pixels(recipe.mirror) };
}

/** One sentence for a reader who cannot see the picture. */
export const describe = (recipe: Recipe): string => sceneFor(recipe.idea, recipe.style, recipe.layout)?.alt ?? DESCRIBE[recipe.layout]!(motifOf(recipe.motif).name);
