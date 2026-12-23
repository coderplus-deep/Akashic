// Seeds, neighbours and the author's own settings.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { artworkFields } from '../../src/lib/artwork/fields.ts';
import { apply, choose, describe } from '../../src/lib/artwork/generator.ts';
import { loadManifest, settle } from '../../src/lib/artwork/manifest.ts';
import { PALETTE_IDS } from '../../src/lib/artwork/palettes.ts';
import { stream } from '../../src/lib/artwork/seed.ts';
import { type EssayInput, STYLE_IDS } from '../../src/lib/artwork/types.ts';
import { ARCHIVE, essay } from './helpers.ts';

const essays = Array.from({ length: 24 }, (_, i) => essay(`essay-${i}`, { tags: ['banking'], date: `2026-10-${String(i + 1).padStart(2, '0')}` }));
/** The reason is a note, not part of the picture. */
const look = (recipe: ReturnType<typeof apply>) => ({ ...recipe, reason: '' });

test('streams are repeatable and independent', () => {
  const take = (key: string) => { const r = stream(key); return Array.from({ length: 5 }, () => r()); };
  assert.deepEqual(take('akashic:v1|a|geometry'), take('akashic:v1|a|geometry'));
  assert.notDeepEqual(take('akashic:v1|a|geometry'), take('akashic:v1|a|texture'));
  // Written down once, so that no change to the arithmetic can slip through.
  assert.deepEqual(take('akashic:v1|a|geometry').map((x) => Math.round(x * 1e6)), [686382, 466089, 47887, 281844, 279199]);
});

test('the same essay always gets the same choice', () => {
  for (const e of ARCHIVE) assert.deepEqual(choose(e), choose(structuredClone(e)));
  const names = ['a', 'b', 'c', 'd'].map((id) => choose(essay(id, { tags: ['banking'] })).recipe.seed);
  assert.equal(new Set(names).size, 4, 'and two essays with the same tags do not share a seed');
});

test('neighbours in the list do not look alike', () => {
  const list = settle(essays, { version: 1, essays: {} });
  list.slice(1).forEach((p, i) => assert.notEqual(p.recipe.style, list[i]!.recipe.style, `${p.key} beside ${list[i]!.key}`));
  assert.ok(new Set(list.map((p) => p.recipe.style)).size >= 5, 'the archive varies');
});

test('what an essay gets does not depend on the order files are read in', () => {
  const byId = (list: EssayInput[]) => Object.fromEntries(settle(list, { version: 1, essays: {} }).map((p) => [p.key, p.recipe]));
  assert.deepEqual(byId([...essays].reverse()), byId(essays));
});

test('a draft never affects a published essay', () => {
  const list = settle([...ARCHIVE, essay('draft', { draft: true, tags: ['banking'], date: '2026-11-03' })], { version: 1, essays: {} });
  assert.deepEqual(list.filter((p) => !p.essay.draft).map((p) => p.recipe), settle(ARCHIVE, { version: 1, essays: {} }).map((p) => p.recipe));
});

/* ── Settings in the frontmatter ────────────────────────────────────── */

const plain = essay('settings', { tags: ['banking', 'digital payments'] }), { recipe: saved, from } = choose(plain);
const withArt = (more: Partial<EssayInput>) => apply({ ...plain, ...more }, saved, from);

test('without settings the saved choice is shown', () => assert.deepEqual(withArt({}), saved));

test('artSeed picks a repeatable alternative, and 0 is a seed like any other', () => {
  assert.deepEqual(withArt({ artSeed: 0 }), withArt({ artSeed: 0 }));
  assert.notEqual(withArt({ artSeed: 0 }).seed, saved.seed);
  assert.equal(new Set([0, 1, 2, 3, 4, 5].map((artSeed) => withArt({ artSeed }).seed)).size, 6);
  for (let artSeed = 0; artSeed < 40; artSeed++) assert.ok(from.ideas.includes(withArt({ artSeed }).idea), 'a seed never leaves the topic');
});

test('a setting changes only what it names', () => {
  for (const artPalette of PALETTE_IDS) assert.deepEqual(look(withArt({ artPalette })), { ...look(saved), palette: artPalette });
  for (const artStyle of STYLE_IDS) {
    const r = withArt({ artStyle });
    assert.equal(r.style, artStyle);
    assert.deepEqual([r.idea, r.motif, r.palette, r.seed, r.mirror], [saved.idea, saved.motif, saved.palette, saved.seed, saved.mirror], artStyle);
    assert.ok(describe(r));
  }
  const both = withArt({ artStyle: 'engraving', artPalette: 'night-atlas', artSeed: 7 });
  assert.deepEqual([both.style, both.palette], ['engraving', 'night-atlas']);
});

test('settings that make no sense are refused in plain words', () => {
  const says = (field: keyof typeof artworkFields, value: unknown) => { const r = artworkFields[field].safeParse(value); return r.success ? '' : r.error.issues[0]!.message; };
  assert.match(says('artStyle', 'cubist'), /"cubist" is not a style. Choose one of: archival-collage, /);
  assert.match(says('artPalette', 'neon'), /"neon" is not a palette/);
  for (const bad of [-1, 1.5, '7', Number.NaN]) assert.match(says('artSeed', bad), /artSeed/);
  for (const bad of ['https://example.com/a.png', '//example.com/a.png', 'images/a.png', '/../secret.png', '/images/a.svg', '/images/a.html', '\\\\host\\a.png']) assert.match(says('cover', bad), /^cover must be/, bad);
  assert.equal(says('cover', '/images/essays/custom-cover.webp'), '');
  assert.equal(says('artSeed', 0), '');
  for (const bad of ['Banking 01', '../x', '']) assert.match(says('artId', bad), /artId may hold/, bad);
  assert.equal(says('artId', 'banking-01'), '');
});

test('the saved choices in this project can all be drawn', () => assert.equal(loadManifest().version, 1));
