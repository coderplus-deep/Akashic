// Artwork that has been published must never change. version-1.json holds one recipe for every arrangement, and
// version-1.jpg shows how each of them looked when version 1 was approved.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { draw } from '../../src/lib/artwork/generator.ts';
import { SCENES } from '../../src/lib/artwork/scenes.ts';
import { PRESSES } from '../../src/lib/artwork/styles/index.ts';
import type { Recipe } from '../../src/lib/artwork/types.ts';

const HERE = fileURLToPath(new URL('./', import.meta.url)), SHEET = join(HERE, 'version-1.jpg'), PREVIEWS = join(HERE, '../../artwork-preview');
const recipes = Object.entries(JSON.parse(readFileSync(join(HERE, 'version-1.json'), 'utf8')) as Record<string, Recipe>);
const TILE = 160, ACROSS = 7, WIDTH = ACROSS * TILE, HEIGHT = Math.ceil(recipes.length / ACROSS) * TILE;
const approved = existsSync(SHEET) ? await sharp(SHEET).removeAlpha().raw().toBuffer() : undefined, now = Buffer.alloc(WIDTH * HEIGHT * 3);
const place = (k: number): [number, number] => [(k % ACROSS) * TILE, Math.floor(k / ACROSS) * TILE];

/** Mean colour of a tile's small squares. Other machines may round a hairline differently, and that should not matter. */
function gist(sheet: Buffer, [left, top]: [number, number]): number[] {
  const size = 10, out: number[] = [];
  for (let y = 0; y < TILE; y += size) for (let x = 0; x < TILE; x += size) for (let c = 0; c < 3; c++) { let sum = 0; for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) sum += sheet[((top + y + j) * WIDTH + left + x + i) * 3 + c]!; out.push(sum / (size * size)); }
  return out;
}

test('every arrangement is on the sheet', () => {
  const have = new Set(recipes.map(([, r]) => `${r.style}/${r.layout}`));
  const want = [...Object.entries(PRESSES).flatMap(([style, p]) => p.layouts.map((l) => `${style}/${l}`)), ...Object.values(SCENES).flat().map((s) => `${s.style}/${s.layout}`)];
  assert.deepEqual(want.filter((w) => !have.has(w)), []);
});

for (const [k, [name, recipe]] of recipes.entries()) test(`${name} looks the way it did`, async () => {
  const p = draw(recipe, 'square', 0.4), tile = await sharp(p.pixels, { raw: { width: p.width, height: p.height, channels: 3 } }).resize(TILE, TILE).raw().toBuffer(), [left, top] = place(k);
  for (let y = 0; y < TILE; y++) tile.copy(now, ((top + y) * WIDTH + left) * 3, y * TILE * 3, (y + 1) * TILE * 3);
  if (!approved) return;
  const a = gist(approved, [left, top]), b = gist(now, [left, top]), off = Math.max(...a.map((v, i) => Math.abs(v - b[i]!)));
  assert.ok(off < 7, `It differs by up to ${off.toFixed(0)} of 255. Published essays would change. If that is what you want, keep version 1 as it is and add a version 2: see GENERATOR_VERSION in generator.ts.`);
});

after(async () => {
  mkdirSync(PREVIEWS, { recursive: true });
  // Compare this with version-1.jpg when a test above fails.
  await sharp(now, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } }).jpeg({ quality: 82, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(join(PREVIEWS, 'version-1-now.jpg'));
});
test('there is an approved sheet to compare with', () => assert.ok(approved, 'tests/artwork/version-1.jpg is missing. Look at artwork-preview/version-1-now.jpg, and copy it there if it is right.'));
