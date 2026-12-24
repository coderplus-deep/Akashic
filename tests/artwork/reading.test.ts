// How tags are read, and which ideas they lead to.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELD_KEYS } from '../../src/consts.ts';
import { CONCEPTS, IDEAS, NEUTRAL, SUBJECTS } from '../../src/lib/artwork/domains.ts';
import { choose, read, subjectOf } from '../../src/lib/artwork/generator.ts';
import { MOTIF_IDS, isMotif } from '../../src/lib/artwork/motifs/index.ts';
import { isPalette } from '../../src/lib/artwork/palettes.ts';
import { SCENES, arrangements, sceneFor } from '../../src/lib/artwork/scenes.ts';
import { cleanTags, meanings, normalise, stem } from '../../src/lib/artwork/vocabulary.ts';
import { essay } from './helpers.ts';

const ideaFor = (tags: string[], field = 'finance', more = {}) => choose(essay('an-essay', { tags, field, ...more })).recipe.idea;

test('words are matched whole, longest phrase first', () => {
  assert.deepEqual(meanings('a chair by the airport'), [], '"ai" is not inside "chair" or "airport"');
  assert.deepEqual(meanings('AI'), ['ai']);
  assert.deepEqual(meanings('data protection'), ['privacy'], 'not also "data"');
  assert.deepEqual(meanings('C++'), ['software']);
  assert.notEqual(normalise('C++'), normalise('C'));
  assert.equal(normalise('  Café—Économie & Money_Markets '), 'cafe economie and money markets');
  assert.equal(normalise("Moore's Law"), normalise('Moore’s law'));
  assert.equal(meanings('सत्य और समय').length, 0, 'an unknown script is not an error');
  assert.deepEqual(meanings('machine learning'), meanings('ML'));
});

test('tags may be a list or one string', () => {
  assert.deepEqual(cleanTags('Banking, digital-payments; compounding'), ['banking', 'compounding', 'digital payments']);
  assert.deepEqual(cleanTags(['b', 'A', '', ' a ']), ['a', 'b']);
  assert.deepEqual(cleanTags(undefined), []);
});

test('order, case, duplicates and other names for the same thing change nothing', () => {
  const same = [['machine learning', 'ethics'], ['ethics', 'machine learning'], ['Ethics', 'MACHINE-LEARNING', 'ethics'], ['machine_learning', ' ethics ']];
  const [first, ...rest] = same.map((tags) => choose(essay('minds', { tags, field: 'technology' })).recipe);
  for (const r of rest) assert.deepEqual(r, first);
  const alias = choose(essay('minds', { tags: ['ML', 'moral'], field: 'technology' })).recipe;
  assert.deepEqual({ ...alias, reason: '' }, { ...first!, reason: '' }, 'aliases give the same picture');
});

test('banking and inflation are different pictures, and each says why', () => {
  const bank = choose(essay('one', { tags: ['banking'] })), fall = choose(essay('two', { tags: ['inflation'] }));
  assert.notEqual(bank.recipe.motif, fall.recipe.motif);
  assert.match(bank.recipe.reason, /tag "banking"/);
  assert.match(fall.recipe.reason, /tag "inflation"/);
  assert.equal(fall.recipe.idea, 'coin-erosion');
});

test('two tags together can mean more than either', () => {
  assert.equal(ideaFor(['digital payments', 'banking']), 'ledger-to-pixels');
  assert.equal(ideaFor(['inflation', 'time']), 'coin-erosion');
  assert.equal(ideaFor(['radio', 'interference'], 'science'), 'wave-drift');
  assert.equal(ideaFor(['astronomy', 'observation'], 'science'), 'celestial-dial');
});

test('weak evidence falls back step by step and never fails', () => {
  const reading = (more: object) => read(essay('x', more));
  assert.equal(reading({ tags: ['banking'] }).basis, 'tags');
  assert.equal(reading({ tags: [] }).basis, 'field');
  const odd = reading({ tags: ['zorbing', 'banking'] });
  assert.deepEqual([odd.basis, odd.unknown], ['tags', ['zorbing']]);
  assert.equal(reading({ tags: ['zorbing'], field: undefined, title: 'On inflation' }).basis, 'words');
  assert.equal(reading({ tags: ['zorbing'], field: undefined }).basis, 'nothing');
  assert.equal(choose(essay('x', { tags: [], field: undefined })).recipe.idea, NEUTRAL);
  for (const tags of [[], ['zorbing'], ['', ' ', '!!'], ['constructor', 'toString', '__proto__'], ['<script>alert(1)</script>'], Array.from({ length: 200 }, (_, i) => `tag ${i}`), Object.keys(CONCEPTS)]) {
    for (const field of [undefined, 'finance', 'unheard of', 'constructor']) assert.ok(isMotif(choose(essay('x', { tags, field })).recipe.motif));
  }
});

test('an essay that joins two fields can show both', () => {
  const both = read(essay('x', { tags: ['compounding', 'memory'] }));
  assert.ok(both.second && both.second !== both.candidates[0]!.idea);
  assert.equal(read(essay('x', { tags: ['compounding'] })).second, undefined);
});

test('every field of the site is understood', () => {
  for (const field of FIELD_KEYS) {
    assert.ok(subjectOf(field), field);
    assert.equal(read(essay('x', { field })).basis, 'field', field);
    assert.notEqual(choose(essay('x', { field })).recipe.idea, NEUTRAL, field);
  }
});

test('the vocabulary holds together', () => {
  const owner = new Map<string, string>(), used = new Set<string>();
  for (const [concept, list] of Object.entries(CONCEPTS)) for (const phrase of list.split(',')) {
    const key = normalise(phrase).split(' ').map(stem).join(' ');
    assert.ok(key, `${concept} has an empty phrase`);
    assert.ok(!owner.has(key) || owner.get(key) === concept, `"${phrase.trim()}" is in both ${owner.get(key)} and ${concept}`);
    owner.set(key, concept);
  }
  for (const [id, idea] of Object.entries(IDEAS)) {
    for (const c of [...idea.from, ...(idea.together ?? []).flat()]) { assert.ok(Object.hasOwn(CONCEPTS, c), `${id}: no concept called ${c}`); used.add(c); }
    assert.ok(idea.fields.every((f) => Object.hasOwn(SUBJECTS, f)), id);
    assert.ok((idea.palettes ?? []).every(isPalette), id);
    const fits = arrangements(idea.motif) as string[];
    for (const at of idea.lean) { const [style, layout] = at.split('/') as [string, string]; assert.ok(fits.includes(at) || sceneFor(id, style, layout), `${id}: ${at} does not suit ${idea.motif}`); }
  }
  for (const c of Object.keys(CONCEPTS)) assert.ok(used.has(c), `no idea uses the concept ${c}`);
  for (const s of Object.values(SUBJECTS)) assert.ok(s.palettes.every(isPalette));
  for (const [id, scenes] of Object.entries(SCENES)) for (const s of scenes) assert.ok(IDEAS[id]!.lean.includes(`${s.style as 'minimal'}/${s.layout}`), `${id}: ${s.layout} is never chosen`);
  assert.deepEqual(MOTIF_IDS.filter((m) => !Object.values(IDEAS).some((i) => i.motif === m)), [], 'subjects that no idea draws');
});
