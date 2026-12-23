/**
 * Paints the garden behind the fox. Every leaf is drawn by index.html, so a
 * change of colour or season is a change there, not a new picture.
 *
 *   npx playwright install chromium          (once)
 *   npm run paint                            everything
 *   npm run paint -- poppies cloud           only these
 *
 * Writes src/assets/garden/{layer}-{day,night}.webp.
 */
import { Buffer } from 'node:buffer';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath, URL } from 'node:url';

const { chromium } = await import('playwright').catch(() => {
  console.error('This needs Playwright, which the site itself does not use: npm install --no-save playwright');
  process.exit(1);
});

const LAYERS = ['garden', 'foxglove', 'poppies', 'seedheads', 'daisies', 'cloud'];
const asked = process.argv.slice(2);
const layers = asked.length ? asked : LAYERS;
const unknown = layers.filter((name) => !LAYERS.includes(name));
if (unknown.length) { console.error(`No such layer: ${unknown.join(', ')}. Choose from ${LAYERS.join(', ')}.`); process.exit(1); }

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(new URL('index.html', import.meta.url).href);
for (const name of layers) for (const hour of ['day', 'night']) {
  const url = await page.evaluate(`paint('${name}', '${hour}', 1.6, ${name === 'garden' ? 0.74 : 0.8})`);
  const file = fileURLToPath(new URL(`../../src/assets/garden/${name}-${hour}.webp`, import.meta.url));
  const data = Buffer.from(url.split(',')[1], 'base64');
  await writeFile(file, data);
  console.log(`${name}-${hour}.webp  ${Math.round(data.length / 1024)} KB`);
}
await browser.close();
