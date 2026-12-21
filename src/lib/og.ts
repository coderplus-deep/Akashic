import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const font = (p: string) => readFile(require.resolve(p));

/** Renders a 1200×630 Open Graph card in the dark palette. */
export async function renderOg({ title, kicker }: { title: string; kicker: string }) {
  const [serif, mono] = await Promise.all([
    font('@fontsource/newsreader/files/newsreader-latin-400-normal.woff'),
    font('@fontsource/geist-mono/files/geist-mono-latin-400-normal.woff'),
  ]);
  const h = (type: string, style: Record<string, unknown>, children?: unknown) => ({ type, props: { style, children } });
  const logo = {
    type: 'svg',
    props: {
      width: 64, height: 64, viewBox: '0 0 96 96', fill: 'none',
      children: [
        { type: 'path', props: { d: 'M22 77 L48 15 L74 77', stroke: '#EEE8DA', 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } },
        { type: 'path', props: { d: 'M33.5 53 L62.5 53', stroke: '#EEE8DA', 'stroke-width': 3.5, 'stroke-linecap': 'round' } },
        { type: 'ellipse', props: { cx: 48, cy: 53, rx: 42, ry: 15, transform: 'rotate(-27 48 53)', stroke: '#C5AB79', 'stroke-width': 2.7 } },
        { type: 'circle', props: { cx: 85.4, cy: 33.9, r: 3.4, fill: '#C5AB79' } },
      ],
    },
  };
  const tree = h('div', { width: 1200, height: 630, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: '#101315', color: '#EEE8DA', fontFamily: 'Newsreader', border: '1px solid #2a3035' }, [
    h('div', { display: 'flex', alignItems: 'center', gap: 20 }, [logo, h('div', { fontSize: 40 }, 'Akashic')]),
    h('div', { display: 'flex', flexDirection: 'column', gap: 24 }, [
      h('div', { fontFamily: 'Geist Mono', fontSize: 22, letterSpacing: 3, color: '#C5AB79', textTransform: 'uppercase' }, kicker),
      h('div', { fontSize: title.length > 60 ? 60 : 76, lineHeight: 1.05, maxWidth: 1000 }, title),
    ]),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const svg = await satori(tree as any, {
    width: 1200, height: 630,
    fonts: [
      { name: 'Newsreader', data: serif, weight: 400, style: 'normal' },
      { name: 'Geist Mono', data: mono, weight: 400, style: 'normal' },
    ],
  });
  return new Resvg(svg).render().asPng();
}
