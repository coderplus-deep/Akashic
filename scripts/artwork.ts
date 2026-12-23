// Akashic SAGE on the command line. Run "npm run artwork" for the list of commands, or read docs/artwork.md.
import { parseFrontmatter } from '@astrojs/markdown-remark';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { type Catalogue, readEssays } from '../src/lib/artwork/catalogue.ts';
import { FORMATS } from '../src/lib/artwork/composition.ts';
import { fitCover } from '../src/lib/artwork/cover.ts';
import { IDEAS } from '../src/lib/artwork/domains.ts';
import { artworkFields } from '../src/lib/artwork/fields.ts';
import { type Picture, apply, describe, draw, read } from '../src/lib/artwork/generator.ts';
import type { Source } from '../src/lib/artwork/images.ts';
import { MANIFEST_FILE, type Manifest, type Piece, faults, readManifest, record, rename, renew, replace, saveManifest, serialise, settle, unused } from '../src/lib/artwork/manifest.ts';
import { ROOT } from '../src/lib/artwork/paths.ts';
import { FORMAT_IDS, type FormatId } from '../src/lib/artwork/types.ts';

const HELP = `Akashic SAGE draws the artwork of every essay from its tags.
You need none of these commands to publish: "npm run dev" and "npm run build" save new artwork on their own.

  npm run artwork -- inspect               every essay, what it shows and why
  npm run artwork -- inspect <essay>       one essay in detail
  npm run artwork -- sync                  save artwork for published essays that have none yet
  npm run artwork -- preview <essay>       draw it to a picture you can open, changing nothing
          --seed 7  --style engraving  --palette night-atlas     …with settings you want to try
  npm run artwork -- reroll <essay>        another picture from the same ideas
  npm run artwork -- reselect <essay>      choose again from the tags as they are now
  npm run artwork -- reset <essay>         take the art settings and custom cover out of the essay
  npm run artwork -- rename <old> <new>    keep the artwork after renaming an essay's file
  npm run artwork -- export <essay>        every format at full size, as PNG files

<essay> is the file name without its ending. Add --yes to save without being asked.
While "npm run dev" is running, http://localhost:4321/sage shows the same things as a page.`;

const FOLDER = 'artwork-preview';
const say = (text = '') => console.log(text);
/** Stops with a message instead of a stack trace. */
class Stop extends Error {}

interface Desk { list: Catalogue; manifest: Manifest; pieces: Piece[]; sound: boolean }
function open(): Desk {
  const list = readEssays(), manifest = readManifest(), wrong = faults(manifest), broken = new Set(wrong.map((f) => f.key));
  for (const { file, text } of list.problems) say(`Note: ${file}: ${text}`);
  for (const { text } of wrong) say(`Note: ${MANIFEST_FILE}: ${text}`);
  // An entry that cannot be drawn counts as missing here, so that `reselect` can replace it.
  const usable: Manifest = { version: 1, essays: Object.fromEntries(Object.entries(manifest.essays).filter(([key]) => !broken.has(key))) };
  return { list, manifest, pieces: settle(list.essays, usable), sound: !list.problems.length && !wrong.length };
}

function find({ pieces }: Desk, name: string | undefined): Piece {
  if (!name) throw new Stop('Which essay? Give its file name without the ending, such as: npm run artwork -- inspect my-essay');
  const id = name.replace(/^.*src\/content\/essays\//, '').replace(/\.mdx?$/, ''), piece = pieces.find((p) => p.essay.id === id) ?? pieces.find((p) => p.key === id);
  if (piece) return piece;
  const close = pieces.filter((p) => p.essay.id.includes(id) || p.essay.title.toLowerCase().includes(id.toLowerCase())).map((p) => p.essay.id);
  throw new Stop(`There is no essay called "${id}". ${close.length ? `Did you mean ${close.join(' or ')}?` : `These exist: ${pieces.map((p) => p.essay.id).join(', ')}.`}`);
}

async function agreed(question: string, yes: boolean): Promise<boolean> {
  if (yes) return true;
  if (!process.stdin.isTTY) { say('Nothing was saved. Add --yes to save it.'); return false; }
  const line = createInterface({ input: process.stdin, output: process.stdout }), answer = await line.question(`${question} (y/N) `);
  line.close();
  if (/^y(es)?$/i.test(answer.trim())) return true;
  say('Nothing was changed.');
  return false;
}

/* ── Pictures ───────────────────────────────────────────────────────── */

const sourceOf = (p: Piece): Source => (p.essay.cover ? { cover: p.essay.cover } : { recipe: p.recipe });
const picture = (s: Source, format: FormatId, scale = 1): Picture | Promise<Picture> => (s.recipe ? draw(s.recipe, format, scale) : fitCover(s.cover, format));

/** Square, article header and featured image of each source, one source to a column. */
async function sheet(sources: Source[], name: string): Promise<string> {
  const wide = 960, gap = 40, header = Math.round(wide / 2.4), small = Math.round((wide - gap) * 0.36), featured = wide - gap - small, layers: { input: Buffer; left: number; top: number }[] = [];
  for (const [k, s] of sources.entries()) {
    const left = gap + k * (wide + gap);
    for (const [format, w, h, x, y] of [['header', wide, header, 0, 0], ['square', small, small, 0, header + gap], ['featured', featured, Math.round((featured * 9) / 16), small + gap, header + gap]] as const) {
      const p = await picture(s, format, Math.min(1, (w * 1.3) / FORMATS[format].w));
      layers.push({ input: await sharp(p.pixels, { raw: { width: p.width, height: p.height, channels: 3 } }).resize(w, h).png().toBuffer(), left: left + x, top: gap + y });
    }
  }
  const file = join(ROOT, FOLDER, `${name.replaceAll('/', '-')}.png`);
  mkdirSync(join(ROOT, FOLDER), { recursive: true });
  await sharp({ create: { width: gap + sources.length * (wide + gap), height: header + small + 3 * gap, channels: 3, background: '#e9e7e0' } }).composite(layers).png().toFile(file);
  return relative(ROOT, file);
}

/* ── Commands ───────────────────────────────────────────────────────── */

const state = (p: Piece) => (p.essay.draft ? 'draft' : p.recorded ? 'saved' : 'not saved');
const settings = ({ essay: e }: Piece) => [e.cover && `cover ${e.cover}`, e.artSeed !== undefined && `artSeed ${e.artSeed}`, e.artStyle && `artStyle ${e.artStyle}`, e.artPalette && `artPalette ${e.artPalette}`].filter(Boolean).join(', ');

function inspect(desk: Desk, name?: string): void {
  if (!name) {
    for (const p of desk.pieces) {
      say(`${p.essay.id}  [${state(p)}]`);
      say(p.essay.cover ? `  your own image: ${p.essay.cover}` : `  ${p.recipe.reason}\n  ${p.recipe.style}/${p.recipe.layout}, ${p.recipe.palette}${settings(p) ? `; set by hand: ${settings(p)}` : ''}`);
      if (p.drifted) say(`  Its tags now suggest something else. To follow them: npm run artwork -- reselect ${p.key}`);
    }
    const unknown = [...new Set(desk.pieces.flatMap((p) => read(p.essay).unknown))].sort(), left = unused(desk.manifest, desk.list.essays);
    if (unknown.length) say(`\nTags with no drawing of their own yet: ${unknown.join(', ')}. docs/artwork.md shows how to add one.`);
    if (left.length) say(`\nSaved artwork that no essay uses: ${left.join(', ')}. If a file was renamed: npm run artwork -- rename <old> <new>`);
    return;
  }
  const p = find(desk, name), now = read(p.essay), { recipe: r, saved: { from } } = p, row = (a: string, b: string) => say(`  ${a.padEnd(15)}${b}`);
  say(`${p.essay.title}  [${state(p)}]`);
  row('File', relative(ROOT, desk.list.files.get(p.essay.id)!));
  row('Saved under', p.key);
  row('Tags', now.tags.join(', ') || 'none');
  if (now.unknown.length) row('Not recognised', now.unknown.join(', '));
  if (settings(p)) row('Set by hand', settings(p));
  if (!p.essay.cover) {
    row('Idea', r.reason);
    row('Subject', `${r.motif}${r.guest ? ` with ${r.guest}` : ''}, for ${from.subject}`);
    row('Drawn as', `${r.style}/${r.layout}, ${r.palette}${r.mirror ? ', mirrored' : ''}`);
    row('Seed', String(r.seed));
    row('Shows', describe(r));
  }
  row('Also possible', now.candidates.filter((c) => c.idea !== r.idea).slice(0, 4).map((c) => IDEAS[c.idea]!.phrase).join('; ') || 'nothing else fits these tags');
  if (p.drifted) say(`\nIts tags have changed since this was chosen (${from.tags.join(', ') || 'no tags'}). To follow them: npm run artwork -- reselect ${p.key}`);
}

function sync(desk: Desk): void {
  if (!desk.sound) throw new Stop('Nothing was saved. Put right the notes above first.');
  const { manifest, added } = record(desk.manifest, desk.pieces), drafts = desk.pieces.filter((p) => p.essay.draft).length;
  for (const p of added) say(`Saved ${p.key}: ${p.saved.recipe.reason}. ${p.saved.recipe.style}, ${p.saved.recipe.palette}.`);
  if (added.length) { saveManifest(manifest); say(`Commit ${MANIFEST_FILE} together with the essay.`); }
  else say(`Every published essay already has its artwork.${drafts ? ` Drafts (${drafts}) follow their tags until they are published.` : ''}`);
}

async function preview(desk: Desk, name: string | undefined, more: { seed?: string; style?: string; palette?: string }): Promise<void> {
  const p = find(desk, name), tried = { ...(more.seed !== undefined ? { artSeed: Number(more.seed) } : {}), ...(more.style ? { artStyle: more.style } : {}), ...(more.palette ? { artPalette: more.palette } : {}) };
  for (const [key, value] of Object.entries(tried)) {
    const checked = artworkFields[key as 'artSeed'].safeParse(value);
    if (!checked.success) throw new Stop(checked.error.issues[0]!.message);
  }
  if (!Object.keys(tried).length) { say(`${p.essay.id}: ${await sheet([sourceOf(p)], p.key)}`); return; }
  const recipe = apply({ ...p.essay, ...tried }, p.saved.recipe, p.saved.from), file = await sheet([sourceOf(p), { recipe }], `${p.key}-try`);
  say(`Left: as it is now. Right: ${recipe.style}/${recipe.layout}, ${recipe.palette}.\n  ${file}`);
  say(`To keep it, put this in the essay's frontmatter:\n${Object.entries(tried).map(([k, v]) => `  ${k}: ${v}`).join('\n')}`);
}

async function change(desk: Desk, how: 'reroll' | 'reselect', name: string | undefined, yes: boolean): Promise<void> {
  const p = find(desk, name);
  if (p.essay.cover) throw new Stop(`"${p.essay.id}" shows your own image (${p.essay.cover}). Take that line out first: npm run artwork -- reset ${p.essay.id}`);
  if (how === 'reroll' && p.essay.artSeed !== undefined) throw new Stop(`"${p.essay.id}" has artSeed ${p.essay.artSeed}, and that decides its picture. Change the number for another one, or take it out: npm run artwork -- reset ${p.essay.id}`);
  const saved = renew(how, p, desk.pieces), next: Piece = { ...p, saved, recipe: apply(p.essay, saved.recipe, saved.from) };
  if (serialise(replace(desk.manifest, p.key, saved)) === serialise(desk.manifest)) { say(`Its tags still lead to the same artwork. For another picture from the same ideas: npm run artwork -- reroll ${p.key}`); return; }
  if (p.essay.draft) say('This is a draft, so it follows its tags anyway. Saving a choice now keeps it from changing again.');
  say(`Now:  ${p.recipe.reason}. ${p.recipe.style}/${p.recipe.layout}, ${p.recipe.palette}.`);
  say(`New:  ${next.recipe.reason}. ${next.recipe.style}/${next.recipe.layout}, ${next.recipe.palette}.`);
  if (settings(p)) say(`Settings in the essay still apply on top: ${settings(p)}.`);
  say(`Look: ${await sheet([sourceOf(p), sourceOf(next)], `${p.key}-${how}`)}  (left: now, right: new)`);
  if (!(await agreed('Save the new one?', yes))) return;
  saveManifest(replace(desk.manifest, p.key, saved));
  say(`Saved in ${MANIFEST_FILE}. ${how === 'reroll' ? 'Not the one? Run it again for the next. ' : ''}To go back, undo the change to that file.`);
}

const ART = Object.keys(artworkFields).filter((k) => k !== 'artId');
async function reset(desk: Desk, name: string | undefined, yes: boolean): Promise<void> {
  const p = find(desk, name), file = desk.list.files.get(p.essay.id)!, text = readFileSync(file, 'utf8'), end = text.indexOf('\n---', 3), head = text.slice(0, end), isArt = (line: string) => ART.some((k) => line.startsWith(`${k}:`));
  const gone = head.split('\n').filter(isArt), kept = head.split('\n').filter((line) => !isArt(line)).join('\n') + text.slice(end);
  if (!gone.length) { say(`"${p.essay.id}" has no art settings. It already shows its saved artwork.`); return; }
  const before = parseFrontmatter(text).frontmatter, after = parseFrontmatter(kept).frontmatter;
  if (JSON.stringify(after) !== JSON.stringify(Object.fromEntries(Object.entries(before).filter(([k]) => !ART.includes(k))))) throw new Stop(`Please take these lines out of ${relative(ROOT, file)} by hand: ${gone.join(' ')}`);
  say(`These lines leave ${relative(ROOT, file)}:\n${gone.map((l) => `  ${l.trimEnd()}`).join('\n')}`);
  say(`Look: ${await sheet([sourceOf(p), { recipe: p.saved.recipe }], `${p.key}-reset`)}  (left: now, right: afterwards)`);
  if (!(await agreed('Take them out?', yes))) return;
  writeFileSync(file, kept);
  say('Done. The essay shows its saved artwork again.');
}

async function move(desk: Desk, from: string | undefined, to: string | undefined, yes: boolean): Promise<void> {
  if (!from || !to) throw new Stop('Give the old name and the new one: npm run artwork -- rename old-name new-name');
  if (!Object.hasOwn(desk.manifest.essays, from)) throw new Stop(`There is no saved artwork called "${from}". ${unused(desk.manifest, desk.list.essays).length ? `No essay uses these: ${unused(desk.manifest, desk.list.essays).join(', ')}.` : 'Every saved piece belongs to an essay.'}`);
  if (desk.pieces.some((p) => p.key === from)) throw new Stop(`The essay "${from}" still exists and uses that artwork. Rename its file first.`);
  const p = desk.pieces.find((q) => q.key === to);
  if (!p) throw new Stop(`There is no essay called "${to}". Rename the file first, then run this again.`);
  const saved = desk.manifest.essays[from]!;
  if (p.recorded) {
    say(`"${to}" already has artwork of its own.\nLook: ${await sheet([{ recipe: p.saved.recipe }, { recipe: saved.recipe }], `${to}-rename`)}  (left: now, right: from "${from}")`);
    if (!(await agreed('Use the older one instead?', yes))) return;
  }
  saveManifest(rename(desk.manifest, from, to));
  say(`"${to}" now has the artwork of "${from}". Commit ${MANIFEST_FILE} together with the renamed essay.`);
}

async function write(desk: Desk, name: string | undefined): Promise<void> {
  const p = find(desk, name), folder = join(FOLDER, p.key.replaceAll('/', '-'));
  mkdirSync(join(ROOT, folder), { recursive: true });
  for (const format of FORMAT_IDS) {
    const { width, height, pixels } = await picture(sourceOf(p), format), file = join(folder, `${format}-${width}x${height}.png`);
    await sharp(pixels, { raw: { width, height, channels: 3 } }).png().toFile(join(ROOT, file));
    say(`  ${file}`);
  }
}

async function main(): Promise<void> {
  const { values, positionals: [command, first, second] } = parseArgs({ allowPositionals: true, options: { yes: { type: 'boolean', short: 'y', default: false }, help: { type: 'boolean', short: 'h' }, seed: { type: 'string' }, style: { type: 'string' }, palette: { type: 'string' } } });
  if (!command || command === 'help' || values.help) return say(HELP);
  const commands: Record<string, () => void | Promise<void>> = {
    inspect: () => inspect(open(), first),
    sync: () => sync(open()),
    preview: () => preview(open(), first, values),
    reroll: () => change(open(), 'reroll', first, values.yes),
    reselect: () => change(open(), 'reselect', first, values.yes),
    reset: () => reset(open(), first, values.yes),
    rename: () => move(open(), first, second, values.yes),
    export: () => write(open(), first),
  };
  if (!Object.hasOwn(commands, command)) throw new Stop(`There is no command called "${command}".\n\n${HELP}`);
  await commands[command]!();
}

try { await main(); } catch (e) {
  const plain = e instanceof Stop || (e as { code?: string }).code?.startsWith('ERR_PARSE_ARGS');
  console.error(plain ? (e as Error).message : e);
  process.exitCode = 1;
}
