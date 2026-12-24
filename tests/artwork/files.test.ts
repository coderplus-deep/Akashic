// Which files count as essays, what they are called, and an author's own images.
import { parseFrontmatter } from '@astrojs/markdown-remark';
import { glob } from 'astro/loaders';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import type * as Catalogue from '../../src/lib/artwork/catalogue.ts';
import { FORMATS } from '../../src/lib/artwork/composition.ts';
import type * as Cover from '../../src/lib/artwork/cover.ts';
import { SITE_FORMATS, heightOf, nameOf, pathOf, slotsOf } from '../../src/lib/artwork/images.ts';
import type { Recipe } from '../../src/lib/artwork/types.ts';
import { page, sandbox } from './helpers.ts';

const FRONT = 'title: An essay\ndescription: About something.\npubDate: 2026-12-01\nfield: finance\ntags: [banking]';

test('essays get the same names here as in Astro', async (t) => {
  const box = sandbox(t), folder = 'src/content/essays';
  for (const name of ['plain.md', 'Hello World.mdx', 'C++ & me.md', 'éclair and Café.md', 'with.dots.v2.md', 'inside/Nested Essay.md', 'inside/index.md', '_underscore.md', '50% off #1.md', '.hidden.md', '.folder/hidden.md', 'notes.txt']) box.write(`${folder}/${name}`, page(FRONT));
  box.write(`${folder}/renamed.md`, page(`${FRONT}\nslug: chosen/by-hand`));
  // Astro's own loader, with just enough around it to run.
  const store = new Map<string, { id: string }>(), silent = { info() {}, warn() {}, error: assert.fail }, type = { getEntryInfo: ({ contents }: { contents: string }) => { const { frontmatter, content } = parseFrontmatter(contents); return { data: frontmatter, body: content }; } };
  await glob({ pattern: '**/*.{md,mdx}', base: `./${folder}` }).load({
    collection: 'essays', logger: silent, generateDigest: String, parseData: async ({ data }: { data: unknown }) => data, entryTypes: new Map([['.md', type], ['.mdx', type]]),
    config: { root: pathToFileURL(box.at('./')), srcDir: pathToFileURL(box.at('src/')) }, store: { keys: () => store.keys(), get: (id: string) => store.get(id), delete: (id: string) => store.delete(id), set: (e: { id: string }) => store.set(e.id, e) },
  } as never);
  const { readEssays } = await box.load<typeof Catalogue>('src/lib/artwork/catalogue.ts');
  assert.deepEqual(readEssays().essays.map((e) => e.id).sort(), [...store.keys()].sort());
  assert.equal(store.size, 10);
});

test('an essay that is still being written is left alone', async (t) => {
  const box = sandbox(t), add = (name: string, text: string) => box.write(`src/content/essays/${name}.md`, text);
  add('empty', ''); add('no-front-matter', 'Text.'); add('half-a-line', '---\ntitle: "An es'); add('no-date', page(FRONT.replace(/pubDate.*/, ''))); add('no-such-field', page(FRONT.replace('finance', 'gossip'))); add('no-title', page(FRONT.replace(/title.*/, ''))); add('ready', page(FRONT));
  const { readEssays } = await box.load<typeof Catalogue>('src/lib/artwork/catalogue.ts'), list = readEssays();
  assert.deepEqual([list.essays.map((e) => e.id), list.problems], [['ready'], []]);
});

test('an archive with nothing in it yet is not a mistake', async (t) => {
  const box = sandbox(t);
  // Git keeps no empty folders, so on a build server this one may be missing altogether.
  rmSync(box.at('src/content'), { recursive: true });
  const { readEssays } = await box.load<typeof Catalogue>('src/lib/artwork/catalogue.ts'), list = readEssays();
  assert.deepEqual([list.essays, list.problems], [[], []]);
});

test('mistakes in the art settings name the file and what to write instead', async (t) => {
  const box = sandbox(t), add = (name: string, line: string) => box.write(`src/content/essays/${name}.md`, page(`${FRONT}\n${line}`));
  add('a', 'artStyle: cubist'); add('b', 'cover: /images/missing.webp'); add('c', 'artId: shared'); add('d', 'artId: shared'); add('e', 'artSeed: "0"');
  const { readEssays } = await box.load<typeof Catalogue>('src/lib/artwork/catalogue.ts'), said = readEssays().problems.map((p) => `${p.file}: ${p.text}`).join('\n').replaceAll('\\', '/');
  for (const part of [/essays\/a\.md: artStyle: "cubist" is not a style/, /essays\/b\.md: cover: there is no file at public\/images\/missing\.webp/, /"c" and "d" both use the artwork name "shared"/, /essays\/e\.md: artSeed: artSeed must be a whole number/]) assert.match(said, part);
});

/* ── Your own image ─────────────────────────────────────────────────── */

/** Width and height of everything close to one colour. */
function extent({ width, height, pixels }: { width: number; height: number; pixels: Uint8Array }, [r, g, b]: number[]) {
  let x0 = width, x1 = -1, y0 = height, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const i = (y * width + x) * 3; if (Math.abs(pixels[i]! - r!) + Math.abs(pixels[i + 1]! - g!) + Math.abs(pixels[i + 2]! - b!) < 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  return { w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

test('your own image fills every placement without being stretched or losing its subject', async (t) => {
  const box = sandbox(t), draw = (w: number, h: number) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#335577"/><rect width="${w / 2}" height="${h}" fill="#553377"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) * 0.36}" fill="#ff2200"/></svg>`));
  box.write('public/images/wide.png', await draw(1600, 700).png().toBuffer());
  box.write('public/images/tall.webp', await draw(600, 1200).webp({ lossless: true }).toBuffer());
  const { fitCover } = await box.load<typeof Cover>('src/lib/artwork/cover.ts');
  for (const cover of ['/images/wide.png', '/images/tall.webp']) for (const format of [...SITE_FORMATS, 'portrait'] as const) {
    const p = await fitCover(cover, format), dot = extent(p, [255, 34, 0]);
    assert.deepEqual([p.width, p.height, p.pixels.length], [FORMATS[format].w, FORMATS[format].h, FORMATS[format].w * FORMATS[format].h * 3]);
    assert.ok(Math.abs(dot.w / dot.h - 1) < 0.03, `${cover} in ${format}: the circle is ${dot.w} × ${dot.h}`);
    assert.ok(dot.h > 0.2 * p.height, `${cover} in ${format}: the circle is still a good size`);
  }
});

test('only images inside public/ can be opened, and a changed image gets a new address', async (t) => {
  const box = sandbox(t), { coverFile, coverDigest } = await box.load<typeof Cover>('src/lib/artwork/cover.ts');
  box.write('secret.png', 'x'); box.write('public/notes.html', 'x'); box.write('public/a.png', 'one');
  for (const bad of ['/../secret.png', '/../../etc/passwd.png', '/notes.html', '/%2e%2e/secret.png']) assert.throws(() => coverFile(bad), /cover: /, bad);
  // A Mac opens a file whatever its capitals. A build server does not.
  box.write('public/Pictures/Me.png', 'x');
  assert.throws(() => coverFile('/pictures/me.PNG'), /the file is called "\/Pictures\/Me\.png"/);
  assert.ok(coverFile('/Pictures/Me.png'));
  const before = coverDigest('/a.png');
  box.write('public/a.png', 'two!');
  assert.notEqual(coverDigest('/a.png'), before);
});

/* ── Addresses ──────────────────────────────────────────────────────── */

test('the address of a picture changes when the picture does, and only then', () => {
  const recipe = (Object.values(JSON.parse(readFileSync(new URL('version-1.json', import.meta.url), 'utf8'))) as Recipe[]).find((r) => !r.guest)!, slot = slotsOf('square')[0]!, name = (more: object) => nameOf({ recipe: { ...recipe, ...more } }, slot);
  assert.equal(name({}), name({ reason: 'worded differently' }));
  for (const more of [{ seed: 1 }, { palette: 'night-atlas' }, { mirror: !recipe.mirror }, { layout: 'x' }, { guest: 'key' }]) assert.notEqual(name({}), name(more), JSON.stringify(more));
  assert.match(pathOf('a-key', { recipe }, slot), /^a-key\/square-160\.[0-9a-f]{12}\.avif$/);
});

test('every size keeps the shape of its format', () => {
  for (const format of SITE_FORMATS) for (const slot of slotsOf(format)) assert.ok(Math.abs(slot.width / heightOf(slot) - FORMATS[format].w / FORMATS[format].h) < 0.01, `${format} ${slot.width}`);
  assert.deepEqual(slotsOf('social'), [{ format: 'social', width: 1200, type: 'jpg' }]);
});
