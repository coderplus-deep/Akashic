// "npm run artwork", run for real on a project of its own.
import assert from 'node:assert/strict';
import { existsSync, renameSync, rmSync } from 'node:fs';
import { test } from 'node:test';
import sharp from 'sharp';
import type { Manifest } from '../../src/lib/artwork/manifest.ts';
import { page, sandbox } from './helpers.ts';

const MANIFEST = 'src/data/artwork-manifest.json', file = (name: string) => `src/content/essays/${name}.md`;
const write = (box: ReturnType<typeof sandbox>, name: string, tags: string, more = '') => box.write(file(name), page(`title: ${name}\ndescription: About something.\npubDate: 2026-12-01\nfield: finance\ntags: [${tags}]\n${more}`));
const saved = (box: ReturnType<typeof sandbox>) => (JSON.parse(box.read(MANIFEST)) as Manifest).essays;

test('from a new essay to saved artwork, and changing it on purpose', (t) => {
  const box = sandbox(t);
  write(box, 'one', 'banking'); write(box, 'two', 'chess'); write(box, 'later', 'bridges', 'draft: true');
  assert.match(box.run('sync').said, /Saved one: .+\n.*Saved two: .+\nCommit src\/data\/artwork-manifest\.json/s);
  const first = saved(box), text = box.read(MANIFEST);
  assert.deepEqual(Object.keys(first), ['one', 'two']);
  assert.match(box.run('sync').said, /already has its artwork\. Drafts \(1\) follow their tags/);
  assert.equal(box.read(MANIFEST), text);

  // The tags change. Nothing moves until it is asked to.
  write(box, 'one', 'inflation');
  assert.match(box.run('inspect').said, /reselect one/);
  box.run('sync');
  assert.equal(box.read(MANIFEST), text);
  const asked = box.run('reselect', 'one');
  assert.match(asked.said, /Now: .+New: .+tag "inflation".+Nothing was saved/s);
  assert.equal(box.read(MANIFEST), text, 'without a yes, nothing is saved');
  assert.ok(existsSync(box.at('artwork-preview/one-reselect.png')), 'there is something to look at first');
  assert.equal(box.run('reselect', 'one', '--yes').code, 0);
  assert.equal(saved(box).one!.recipe.idea, 'coin-erosion');
  assert.deepEqual(saved(box).two, first.two);
  assert.match(box.run('reselect', 'one', '--yes').said, /still lead to the same artwork/);

  box.run('reroll', 'two', '--yes');
  assert.equal(saved(box).two!.roll, 1);
  assert.notDeepEqual(saved(box).two!.recipe, first.two!.recipe);
});

test('"npm run new" gives a draft that is ready for its tags, even for the very first essay', (t) => {
  const box = sandbox(t), name = 'src/content/essays/what-banks-sell.mdx';
  rmSync(box.at('src/content'), { recursive: true });
  assert.match(box.start('What Banks Sell').said, /Created src\/content\/essays\/what-banks-sell\.mdx/);
  assert.match(box.run('inspect').said, /what-banks-sell {2}\[draft\]/);
  box.write(name, box.read(name).replace('tags: []', 'tags: [banking]').replace('draft: true', 'draft: false'));
  assert.match(box.run('sync').said, /Saved what-banks-sell: .+tag "banking"/);
});

test('reset takes out the art settings and nothing else', (t) => {
  const box = sandbox(t);
  box.write('public/images/mine.png', 'x');
  write(box, 'one', 'banking');
  const plain = box.read(file('one'));
  for (const text of [plain, plain.replace(/\n/g, '\r\n')]) {
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    box.write(file('one'), text.replace('tags: [banking]', ['tags: [banking]', 'artSeed: 0', "artStyle: 'minimal'", 'coverAlt: "A thing: with a colon"'].join(eol)).replace('Text.', 'artSeed: 4 is only text here.'));
    assert.match(box.run('reset', 'one').said, /Nothing was saved/);
    assert.match(box.read(file('one')), /artSeed: 0/);
    assert.match(box.run('reset', 'one', '--yes').said, /shows its saved artwork again/);
    assert.equal(box.read(file('one')), text.replace('Text.', 'artSeed: 4 is only text here.'));
  }
  assert.match(box.run('reset', 'one', '--yes').said, /has no art settings/);
});

test('rename brings the artwork along', (t) => {
  const box = sandbox(t);
  write(box, 'old', 'banking'); box.run('sync');
  const { old } = saved(box);
  assert.match(box.run('rename', 'old', 'new').said, /still exists/);
  renameSync(box.at(file('old')), box.at(file('new')));
  assert.match(box.run('inspect').said, /no essay uses: old\. If a file was renamed/);
  assert.match(box.run('rename', 'old', 'new').said, /"new" now has the artwork of "old"/);
  assert.deepEqual([Object.keys(saved(box)), saved(box).new!.recipe], [['new'], old!.recipe]);
  // Someone built the site before thinking of it: the new name already has artwork of its own.
  write(box, 'third', 'banking'); box.run('sync'); rmSync(box.at(file('new')));
  assert.match(box.run('rename', 'new', 'third').said, /already has artwork of its own.+Nothing was saved/s);
  box.run('rename', 'new', 'third', '--yes');
  assert.deepEqual(saved(box).third!.recipe, old!.recipe);
});

test('preview and export make pictures and change nothing', async (t) => {
  const box = sandbox(t);
  write(box, 'one', 'banking'); box.run('sync');
  const text = box.read(MANIFEST), said = box.run('preview', 'one', '--seed', '0', '--palette', 'night-atlas').said;
  assert.match(said, /artSeed: 0\n {2}artPalette: night-atlas/);
  assert.ok((await sharp(box.at('artwork-preview/one-try.png')).metadata()).width! > 1000);
  assert.equal(box.run('export', 'one').code, 0);
  for (const size of ['square-1000x1000', 'portrait-1000x1250', 'featured-1600x900', 'header-1920x800', 'social-1200x630']) {
    const { width, height } = await sharp(box.at(`artwork-preview/one/${size}.png`)).metadata();
    assert.equal(`${width}x${height}`, size.split('-')[1]);
  }
  assert.equal(box.read(MANIFEST), text);
});

test('an entry that can no longer be drawn can be replaced', (t) => {
  const box = sandbox(t);
  write(box, 'one', 'banking'); write(box, 'two', 'chess'); box.run('sync');
  box.write(MANIFEST, box.read(MANIFEST).replace(/"motif": "[^"]+"/, '"motif": "unicorn"'));
  assert.match(box.run('sync').said, /"unicorn".+To choose again: npm run artwork -- reselect one\nNothing was saved/s);
  assert.equal(box.run('reselect', 'one', '--yes').code, 0);
  assert.match(box.run('sync').said, /Every published essay already has its artwork/);
});

test('mistakes get an answer, not a stack trace', (t) => {
  const box = sandbox(t);
  write(box, 'on-banks', 'banking');
  for (const [words, answer] of [[[], /npm run artwork -- inspect/], [['dance'], /no command called "dance"/], [['inspect', 'banks'], /Did you mean on-banks\?/], [['inspect', 'zzz'], /These exist: on-banks/], [['reroll'], /Which essay\?/], [['preview', 'on-banks', '--style', 'cubist'], /"cubist" is not a style/], [['preview', 'on-banks', '--seed', 'x'], /artSeed must be a whole number/], [['rename', 'a'], /old name and the new one/], [['sync', '--loud'], /--loud/]] as [string[], RegExp][]) {
    const { said } = box.run(...words);
    assert.match(said, answer);
    assert.doesNotMatch(said, /\n\s+at /, words.join(' '));
  }
});

test('artSeed and artStyle give the same picture after the engine learns new things', (t) => {
  const box = sandbox(t), names = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  for (const [k, name] of names.entries()) write(box, name, 'banking', `artSeed: ${k}`);
  write(box, 'styled', 'chess', 'artStyle: halftone');
  box.run('sync');
  const look = () => [...names, 'styled'].map((n) => /Drawn as.*\n.*Seed.*/.exec(box.run('inspect', n).said)![0]);
  const then = look(), text = box.read(MANIFEST);
  const change = (path: string, from: RegExp, to: string) => { const code = box.read(path); assert.match(code, from); box.write(path, code.replace(from, to)); };
  change('src/lib/artwork/palettes.ts', /export const PALETTES = \{/, `$&\n${Array.from({ length: 30 }, (_, k) => `  'new-${k}': { paper: '#ffffff', ink: '#000000', second: '#888888', accent: '#ff0000' },`).join('\n')}`);
  change('src/lib/artwork/generator.ts', /GENERATOR_VERSION = 1;/, 'GENERATOR_VERSION = 2;');
  assert.deepEqual(look(), then);
  box.run('sync');
  assert.equal(box.read(MANIFEST), text);
});
