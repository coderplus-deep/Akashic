// The manifest: what is saved, what may change it, and what may not.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { clashes } from '../../src/lib/artwork/catalogue.ts';
import { apply } from '../../src/lib/artwork/generator.ts';
import { type Manifest, emptyManifest, faults, formerName, loadManifest, record, rename, renew, replace, saveManifest, serialise, settle, unused } from '../../src/lib/artwork/manifest.ts';
import type { EssayInput } from '../../src/lib/artwork/types.ts';
import { ARCHIVE, essay } from './helpers.ts';

/** Publishes everything that has no artwork yet. */
const publish = (list: EssayInput[], m: Manifest = emptyManifest()) => record(m, settle(list, m)).manifest;
const shown = (list: EssayInput[], m: Manifest) => Object.fromEntries(settle(list, m).map((p) => [p.key, p.recipe]));
const edit = (id: string, more: Partial<EssayInput>) => ARCHIVE.map((e) => (e.id === id ? { ...e, ...more } : e));
const saved = publish(ARCHIVE), before = shown(ARCHIVE, saved);

test('publishing saves every essay once', () => {
  assert.deepEqual(Object.keys(saved.essays).sort(), ARCHIVE.map((e) => e.id).sort());
  assert.equal(record(saved, settle(ARCHIVE, saved)).added.length, 0);
  assert.equal(publish(ARCHIVE, saved), saved, 'and a second time there is nothing to do');
  assert.deepEqual(faults(saved), []);
});

test('nothing about the essay or the archive moves saved artwork', () => {
  const same = (list: EssayInput[], what: string) => { const after = shown(list, saved); for (const key of Object.keys(before)) if (after[key]) assert.deepEqual(after[key], before[key], `${what}: ${key}`); };
  same([...ARCHIVE].reverse(), 'files read in another order');
  same(edit('what-banks-sell', { title: 'A new title', description: 'A new description', date: '2027-01-01' }), 'title, description and date');
  same(edit('what-banks-sell', { tags: ['trust', 'BANKING', 'banking'] }), 'tags reordered');
  same(edit('what-banks-sell', { tags: ['inflation'] }), 'tags changed');
  same(edit('what-banks-sell', { field: 'philosophy' }), 'field changed');
  same([...ARCHIVE, essay('one-more', { tags: ['banking'], date: '2026-11-03' })], 'an essay added in between');
  same(ARCHIVE.slice(1), 'an essay removed');
  assert.equal(serialise(publish(edit('what-banks-sell', { tags: ['inflation'] }), saved)), serialise(saved));
});

test('changed tags are noticed, and only when they mean something else', () => {
  const drifted = (tags: string[]) => settle(edit('what-banks-sell', { tags }), saved).filter((p) => p.drifted).map((p) => p.key);
  assert.deepEqual(drifted(['trust', 'banking']), []);
  assert.deepEqual(drifted(['Banks', 'trust']), [], 'another word for the same thing');
  assert.deepEqual(drifted(['inflation']), ['what-banks-sell']);
});

test('reselect and reroll change one essay and leave the rest', () => {
  const list = edit('what-banks-sell', { tags: ['inflation'] });
  for (const how of ['reselect', 'reroll'] as const) {
    const pieces = settle(list, saved), target = pieces.find((p) => p.key === 'what-banks-sell')!, next = replace(saved, target.key, renew(how, target, pieces));
    const { 'what-banks-sell': now, ...others } = next.essays, { 'what-banks-sell': was, ...untouched } = saved.essays;
    assert.deepEqual(others, untouched);
    assert.notDeepEqual(now!.recipe, was!.recipe);
    if (how === 'reselect') assert.equal(now!.recipe.idea, 'coin-erosion', 'the new tags count');
    else assert.ok(was!.from.ideas.includes(now!.recipe.idea), 'the old ideas are kept');
  }
});

test('rolling again and again keeps giving something new, in an order that never changes', () => {
  const roll = () => { let m = saved; const seen: string[] = []; for (let i = 0; i < 6; i++) { const pieces = settle(ARCHIVE, m), t = pieces.find((p) => p.key === 'what-banks-sell')!; m = replace(m, t.key, renew('reroll', t, pieces)); seen.push(JSON.stringify(m.essays[t.key]!.recipe)); } return seen; };
  assert.deepEqual(roll(), roll());
  assert.equal(new Set(roll()).size, 6);
});

test('taking a setting away brings the saved artwork back', () => {
  for (const more of [{ artSeed: 0 }, { artStyle: 'minimal' }, { artPalette: 'night-atlas' }, { artSeed: 4, artStyle: 'engraving', artPalette: 'night-atlas' }, { cover: '/images/x.png' }]) {
    const m = publish(edit('what-banks-sell', more), saved);
    const { held, ...rest } = m.essays['what-banks-sell']!, decides = 'artSeed' in more || 'artStyle' in more;
    assert.equal(serialise({ version: 1, essays: { ...m.essays, 'what-banks-sell': rest } }), serialise(saved), 'the choice itself is never touched');
    assert.equal(Boolean(held), decides, 'only a setting that decides the picture is saved beside it');
    assert.notEqual(held?.recipe.palette, 'night-atlas', 'without the palette, which is laid on top');
    assert.deepEqual(shown(ARCHIVE, m), before);
  }
  // Even when the essay was published with the settings already in it.
  const first = publish(edit('what-banks-sell', { artStyle: 'minimal', artPalette: 'night-atlas' })), piece = settle(ARCHIVE, first).find((p) => p.key === 'what-banks-sell')!;
  assert.deepEqual(piece.recipe, piece.saved.recipe);
});

test('the manifest keeps what the current setting came to, and nothing older', () => {
  const at = (m: Manifest) => m.essays['what-banks-sell']!.held?.for, look = (more: Partial<EssayInput>, m: Manifest) => shown(edit('what-banks-sell', more), m)['what-banks-sell']!;
  const four = publish(edit('what-banks-sell', { artSeed: 4 }), saved), nine = publish(edit('what-banks-sell', { artSeed: 9 }), four);
  assert.deepEqual([at(four), at(nine)], ['artSeed 4', 'artSeed 9']);
  assert.equal(publish(edit('what-banks-sell', { artSeed: 9 }), nine), nine, 'a second time there is nothing to do');
  assert.deepEqual(look({ artSeed: 9 }, nine), look({ artSeed: 9 }, saved), 'saving it does not change it');
  assert.deepEqual(look({ artSeed: 4 }, nine), look({ artSeed: 4 }, saved), 'what was saved for one number is not shown for another');
  assert.equal(look({ artSeed: 9, artPalette: 'night-atlas' }, nine).palette, 'night-atlas');
  assert.equal(publish(edit('what-banks-sell', { artSeed: 9, draft: true }), saved), saved, 'a draft saves nothing');
  assert.equal(faults({ version: 1, essays: { x: { ...nine.essays['what-banks-sell']!, held: { for: 'artSeed 9', recipe: { ...before['what-banks-sell']!, palette: 'gone' as never } } } } }).length, 1);
});

test('a rename keeps the picture, and so do its seeds', () => {
  const list = ARCHIVE.map((e) => (e.id === 'what-banks-sell' ? { ...e, id: 'banks' } : e)), was = saved.essays['what-banks-sell']!;
  assert.deepEqual(unused(saved, list), ['what-banks-sell']);
  assert.equal(formerName(settle(list, saved).find((p) => p.key === 'banks')!, saved, list), 'what-banks-sell');
  const moved = rename(saved, 'what-banks-sell', 'banks'), now = moved.essays.banks!;
  assert.deepEqual(now.recipe, was.recipe);
  assert.deepEqual(unused(moved, list), []);
  const old = { ...ARCHIVE[0]!, artSeed: 5 }, seeded = (e: EssayInput, s: typeof was) => apply(e, s.recipe, s.from);
  assert.deepEqual(seeded({ ...old, id: 'banks' }, now), seeded(old, was));
  const twice = rename(moved, 'banks', 'banking').essays.banking!;
  assert.deepEqual(seeded({ ...old, id: 'banking' }, twice), seeded(old, was), 'after a second rename too');
  // The other way: an artId in the essay, and nothing to run.
  assert.deepEqual(shown(ARCHIVE.map((e) => (e.id === 'what-banks-sell' ? { ...e, id: 'banks', artId: 'what-banks-sell' } : e)), saved), before);
});

test('two essays cannot share a name by accident', () => {
  assert.deepEqual(clashes(ARCHIVE), []);
  assert.match(clashes([...ARCHIVE, essay('copy', { artId: 'what-banks-sell' })])[0]!, /"what-banks-sell" and "copy" both use the artwork name "what-banks-sell"\. Give one of them a different artId\./);
});

test('drafts are not saved until they are published', () => {
  const draft = essay('draft', { draft: true, tags: ['chess'] });
  assert.equal(serialise(publish([...ARCHIVE, draft], saved)), serialise(saved));
  assert.ok(publish([...ARCHIVE, { ...draft, draft: false }], saved).essays.draft);
});

test('the file is written only when something changed, with its entries in order', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'sage-')), file = join(folder, 'data', 'manifest.json');
  t.after(() => rmSync(folder, { recursive: true }));
  assert.deepEqual(loadManifest(file), emptyManifest());
  assert.equal(saveManifest(saved, file), true);
  const text = readFileSync(file, 'utf8'), long = new Date('2020-01-01');
  assert.deepEqual(Object.keys((JSON.parse(text) as Manifest).essays), ARCHIVE.map((e) => e.id).sort());
  utimesSync(file, long, long);
  assert.equal(saveManifest({ version: 1, essays: Object.fromEntries(Object.entries(saved.essays).reverse()) }, file), false);
  writeFileSync(file, text.replace(/\n/g, '\r\n')); utimesSync(file, long, long);
  assert.equal(saveManifest(saved, file), false, 'Windows line endings are not a change');
  assert.equal(statSync(file).mtimeMs, long.valueOf());
  assert.deepEqual(loadManifest(file), saved);
});

test('a damaged file is reported in words that help', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'sage-')), file = join(folder, 'manifest.json'), text = serialise(saved);
  t.after(() => rmSync(folder, { recursive: true }));
  const says = (content: string) => { writeFileSync(file, content); try { loadManifest(file); return ''; } catch (e) { return (e as Error).message; } };
  assert.match(says(`<<<<<<< HEAD\n${text}`), /If git left lines such as <<<<<<</);
  assert.match(says('[]'), /It should hold/);
  assert.match(says(text.replace(/"palette": "[^"]+"/, '"palette": "neon"')), /uses a palette called "neon".+To choose again: npm run artwork -- reselect /);
  assert.match(says(text.replace(/"motif": "[^"]+"/, '"motif": "unicorn"')), /"unicorn"/);
  assert.match(says(text.replace(/"layout": "[^"]+"/, '"layout": "sideways"')), /sideways/);
});
