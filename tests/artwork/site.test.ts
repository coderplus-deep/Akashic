// The whole site, built from a few essays of its own: what readers get, and what they must never get.
import assert from 'node:assert/strict';
import { existsSync, rmSync } from 'node:fs';
import { test } from 'node:test';
import sharp from 'sharp';
import { page, website } from './helpers.ts';

const essays = {
  'pricing-patience.md': page('title: Pricing patience\ndescription: What waiting costs.\npubDate: 2026-11-30\nfield: economics\ntags: [Inflation, Savings]\nfeatured: true', 'First paragraph.\n\n## A heading\n\nMore.'),
  'counting-in-the-dark.md': page('title: Counting in the dark\ndescription: On chance.\npubDate: 2026-11-20\nfield: mathematics\ntags: [probability]\nartwork: orbit # a setting from before, which should do no harm'),
  'a-picture-of-my-own.md': page('title: A picture of my own\ndescription: Mine.\npubDate: 2026-11-10\nfield: philosophy\ntags: [memory]\ncover: /images/mine.png\ncoverAlt: Red paper'),
  'half-finished.md': page('title: Half finished secret\ndescription: Not yet.\npubDate: 2026-12-01\nfield: science\ntags: [quantum mechanics]\ndraft: true'),
};
const MANIFEST = 'src/data/artwork-manifest.json';
const all = (text: string, what: RegExp) => [...text.matchAll(what)].map((m) => m[1]!);

test('a built site', async (t) => {
  const site = website(t, essays);
  site.write('public/images/mine.png', await sharp({ create: { width: 1200, height: 1000, channels: 3, background: '#b03030' } }).png().toBuffer());
  const first = site.build('computer');
  assert.equal(first.code, 0, first.said);
  const files = site.list('dist'), pages = files.filter((f) => f.endsWith('.html')), manifest = site.read(MANIFEST), html = (f: string) => site.read(`dist/${f}`);
  const home = html('index.html'), archive = html('archive/index.html'), article = html('essays/pricing-patience/index.html');

  await t.test('shows each essay the same artwork in the archive, in the featured slot and above the first paragraph', () => {
    const drawn = (text: string, format: string) => all(text, new RegExp(`src="/artwork/([^"/]+)/${format}-`, 'g'));
    assert.deepEqual(drawn(home, 'featured'), ['pricing-patience']);
    assert.deepEqual(drawn(archive, 'square'), ['pricing-patience', 'counting-in-the-dark', 'a-picture-of-my-own']);
    assert.deepEqual(drawn(article, 'header'), ['pricing-patience']);
    assert.ok(article.indexOf('/header-') < article.indexOf('First paragraph.'));
  });

  await t.test('links only to pictures that exist, at the size it says', async () => {
    const linked = new Set(pages.flatMap((f) => all(html(f), /(?:https:\/\/example\.com)?\/(artwork\/[\w./-]+\.(?:avif|webp|jpg))/g)));
    assert.ok(linked.size > 20);
    assert.deepEqual([...linked].filter((f) => !files.includes(f)), []);
    for (const f of linked) assert.equal((await sharp(site.at(`dist/${f}`)).metadata()).width, Number(/-(\d+)\./.exec(f)![1]), f);
    const shown = pages.flatMap((f) => all(html(f), /(<img [^>]*\/artwork\/[^>]*>)/g));
    assert.deepEqual(shown.filter((tag) => !/ width="\d+" height="\d+"/.test(tag)), []);
  });

  await t.test('gives each essay a link preview that every app can read', async () => {
    const [url] = all(article, /<meta property="og:image" content="([^"]+)"/g), file = url!.replace('https://example.com/', 'dist/');
    assert.match(url!, /^https:\/\/example\.com\/artwork\/pricing-patience\/social-1200\.\w+\.jpg$/);
    const { width, height, format } = await sharp(site.at(file)).metadata();
    assert.deepEqual([width, height, format], [1200, 630, 'jpeg']);
    assert.match(article, /<meta property="og:image:alt" content="[^"]{20,}"/);
    assert.match(html('about/index.html'), /og:image" content="https:\/\/example\.com\/og\/default\.png"/);
  });

  await t.test('puts an image of your own in every placement', async () => {
    const mine = files.filter((f) => f.startsWith('artwork/a-picture-of-my-own/'));
    assert.ok(mine.length > 10);
    for (const f of mine) {
      const middle = (await sharp(site.at(`dist/${f}`)).stats()).channels.map((c) => c.mean);
      assert.ok([176, 48, 48].every((v, i) => Math.abs(middle[i]! - v) < 6), `${f}: ${middle.map(Math.round)}`);
    }
  });

  await t.test('names the picture once and stays quiet beside headings', () => {
    assert.equal(all(article, /(<h1)[ >]/g).length, 1);
    assert.match(all(article, /(<img [^>]*\/header-[^>]*>)/g)[0]!, /alt="[^"]{20,}".*loading="eager" fetchpriority="high"/);
    for (const tag of all(archive, /(<img [^>]*\/artwork\/[^>]*>)/g)) assert.match(tag, / alt(="")? loading="lazy"/);
    assert.match(html('essays/a-picture-of-my-own/index.html'), /<img [^>]*alt="Red paper"/);
  });

  await t.test('keeps drafts and the preview page to yourself', () => {
    assert.deepEqual(files.filter((f) => /sage|half-finished/i.test(f)), []);
    const readable = files.filter((f) => /\.(html|xml|json|js|css|txt)$/.test(f));
    assert.deepEqual(readable.filter((f) => /half.finished|akashic sage/i.test(html(f))), []);
    assert.doesNotMatch(manifest, /half-finished/);
  });

  await t.test('sends no drawing code to the browser', () => {
    assert.deepEqual(files.filter((f) => /\.m?js$/.test(f)).filter((f) => /akashic:v1|resvg|sage-clip/.test(html(f))), []);
  });

  await t.test('comes out the same again on a build server, which writes nothing', () => {
    // One menu on the site gets a random id each time. That is not artwork.
    const steady = (text: string) => text.replace(/share-menu-\w+/g, ''), before = new Map(files.map((f) => [f, /\.(html|xml)$/.test(f) ? steady(html(f)) : site.read(`dist/${f}`)]));
    const second = site.build('server');
    assert.equal(second.code, 0, second.said);
    assert.equal(site.read(MANIFEST), manifest);
    assert.deepEqual(site.list('dist'), files);
    assert.deepEqual(files.filter((f) => (/\.(html|xml)$/.test(f) ? steady(html(f)) : site.read(`dist/${f}`)) !== before.get(f)), []);
  });

  await t.test('says which artwork or seed is not saved when a build server meets one, and builds it all the same', () => {
    site.write('src/content/essays/late.md', page('title: Late\ndescription: New.\npubDate: 2026-12-02\nfield: science\ntags: [gravity]'));
    site.write('src/content/essays/counting-in-the-dark.md', essays['counting-in-the-dark.md'].replace('artwork: orbit', 'artSeed: 7\nartwork: orbit'));
    const third = site.build('server');
    assert.equal(third.code, 0, third.said);
    assert.match(third.said, /The artwork of 2 essays is not saved yet: late, counting-in-the-dark \(artSeed 7\)\. .*npm run artwork -- sync/s);
    assert.equal(site.read(MANIFEST), manifest);
    assert.ok(site.list('dist').some((f) => f.startsWith('artwork/late/header-')));
  });
});

test('a site with no essays and nothing saved yet still builds', (t) => {
  const site = website(t, {});
  rmSync(site.at(MANIFEST));
  assert.ok(!existsSync(site.at('src/content/essays')));
  const built = site.build('server');
  assert.equal(built.code, 0, built.said);
  assert.ok(site.list('dist').includes('index.html'));
});
