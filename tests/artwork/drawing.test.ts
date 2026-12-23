// The drawings themselves: every subject, every format, the same every time.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FORMATS } from '../../src/lib/artwork/composition.ts';
import { NEUTRAL } from '../../src/lib/artwork/domains.ts';
import { type Picture, choose, describe, draw } from '../../src/lib/artwork/generator.ts';
import { MOTIF_IDS, motifOf } from '../../src/lib/artwork/motifs/index.ts';
import { PALETTES, type PaletteId } from '../../src/lib/artwork/palettes.ts';
import { extentOf } from '../../src/lib/artwork/relief.ts';
import { stream } from '../../src/lib/artwork/seed.ts';
import { FORMAT_IDS, type Recipe } from '../../src/lib/artwork/types.ts';
import { essay } from './helpers.ts';

const HERE = fileURLToPath(new URL('./', import.meta.url)), ENGINE = join(HERE, '../../src/lib/artwork');
const recipes = JSON.parse(readFileSync(join(HERE, 'version-1.json'), 'utf8')) as Record<string, Recipe>;
const digest = (p: Picture) => createHash('sha256').update(p.pixels).digest('hex');

/** How much of a picture is close to a colour. */
function share({ pixels }: Picture, colour: string, within = 40): number {
  const c = [1, 3, 5].map((k) => parseInt(colour.slice(k, k + 2), 16));
  let hits = 0;
  for (let i = 0; i < pixels.length; i += 3) if (Math.max(Math.abs(pixels[i]! - c[0]!), Math.abs(pixels[i + 1]! - c[1]!), Math.abs(pixels[i + 2]! - c[2]!)) < within) hits++;
  return hits / (pixels.length / 3);
}

test('one recipe makes the same argument in every format', () => {
  for (const [name, recipe] of Object.entries(recipes)) {
    const { paper, ink, accent } = PALETTES[recipe.palette as PaletteId];
    for (const format of FORMAT_IDS) {
      const p = draw(recipe, format, 0.2), { w, h } = FORMATS[format];
      assert.deepEqual([p.width, p.height, p.pixels.length], [w * 0.2, h * 0.2, w * h * 0.12], `${name}, ${format}`);
      // The smallest one, gold coins in the pan of a scale, is about twelve of the 61,440 pixels here.
      assert.ok(share(p, accent, 60) > 0.0001, `${name}, ${format}: the marked detail is missing`);
      assert.ok(share(p, paper) + share(p, ink) > 0.05, `${name}, ${format}: the palette is missing`);
    }
  }
});

test('the same recipe gives the same pixels, also in another process', () => {
  const some = Object.values(recipes).filter((_, k) => k % 5 === 0), code = `import { createHash } from 'node:crypto'; import { draw } from ${JSON.stringify(pathToFileURL(join(ENGINE, 'generator.ts')).href)};
    for (const r of ${JSON.stringify(some)}) console.log(createHash('sha256').update(draw(r, 'featured', 0.4).pixels).digest('hex'));`;
  const there = execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--input-type=module', '-e', code], { encoding: 'utf8' }).trim().split('\n');
  // Drawn in the opposite order here, so nothing may leak from one picture into the next.
  assert.deepEqual([...some].reverse().map((r) => digest(draw(r, 'featured', 0.4))).reverse(), there);
});

test('every subject has a shape, a mark and a description', () => {
  for (const id of MOTIF_IDS) {
    const subject = motifOf(id).make(stream(`test|${id}`)), { left, top, right, bottom } = extentOf(subject);
    assert.ok(right - left > 0.3 && bottom - top > 0.2, `${id} is ${(right - left).toFixed(2)} × ${(bottom - top).toFixed(2)}`);
    assert.ok([left, top, right, bottom].every((v) => Math.abs(v) <= 1.6), `${id} is far larger than its place`);
    assert.match(motifOf(id).name, /^(a|an|the|two|three|stacks|arches) /, id);
  }
});

test('an essay that says nothing still gets a real picture', () => {
  const { recipe } = choose(essay('x', { field: undefined, tags: ['zorbing'] }));
  assert.equal(recipe.idea, NEUTRAL);
  const p = draw(recipe, 'square', 0.3), { paper, ink } = PALETTES[recipe.palette as PaletteId];
  assert.ok(share(p, ink) > 0.02 && share(p, paper) > 0.02);
  assert.ok(describe(recipe).length > 20);
});

test('a recipe from a newer version is refused, not drawn wrongly', () => assert.throws(() => draw({ ...Object.values(recipes)[0]!, v: 99 }, 'square', 0.1), /made by version 99/));

test('nothing in the drawing code is unseeded, timed or fetched', () => {
  const drawing = ['composition.ts', 'generator.ts', 'manifest.ts', 'primitives.ts', 'relief.ts', 'scenes.ts', 'seed.ts', 'svg.ts', 'textures.ts', 'vocabulary.ts', ...['motifs', 'styles'].flatMap((d) => readdirSync(join(ENGINE, d)).map((f) => join(d, f)))];
  for (const file of drawing) {
    const code = readFileSync(join(ENGINE, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.doesNotMatch(code, /Math\.random|Date\.now|new Date|performance\.|\bfetch\(|https?:\/\/(?!www\.w3\.org\/2000\/svg)/, file);
  }
});
