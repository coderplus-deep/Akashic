import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { TestContext } from 'node:test';
import type { EssayInput } from '../../src/lib/artwork/types.ts';

/** An essay with as little in it as possible. */
export const essay = (id: string, more: Partial<EssayInput> = {}): EssayInput => ({ id, title: '', description: '', field: 'finance', tags: [], date: '2026-12-01', ...more });

/** A small archive to publish things into. */
export const ARCHIVE: EssayInput[] = [
  essay('what-banks-sell', { title: 'What banks sell', tags: ['banking', 'trust'], date: '2026-11-02' }),
  essay('proof-without-words', { title: 'Proof without words', field: 'mathematics', tags: ['proof', 'geometry'], date: '2026-11-09' }),
  essay('the-web-forgets', { title: 'The web forgets', field: 'technology', tags: ['internet', 'archives', 'memory'], date: '2026-11-16' }),
  essay('stoics-and-traffic', { title: 'Stoics and traffic', field: 'philosophy', tags: ['stoicism', 'patience'], date: '2026-11-23' }),
  essay('cells-were-cities-first', { title: 'Cells were cities first', field: 'science', tags: ['biology', 'cells'], date: '2026-11-30' }),
];

const PROJECT = fileURLToPath(new URL('../../', import.meta.url));

/** The engine and its commands in a folder of their own, so that a test can publish essays without touching yours. */
export function sandbox(t: TestContext) {
  const folder = mkdtempSync(join(tmpdir(), 'sage-')), at = (file: string) => join(folder, file);
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  for (const part of ['src/lib/artwork', 'src/consts.ts', 'scripts/artwork.ts', 'scripts/new-essay.mjs', 'package.json']) cpSync(join(PROJECT, part), at(part), { recursive: true });
  for (const part of ['src/content/essays', 'public']) mkdirSync(at(part), { recursive: true });
  symlinkSync(join(PROJECT, 'node_modules'), at('node_modules'), 'junction');
  const command = (script: string, words: string[]) => {
    const r = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', at(script), ...words], { cwd: folder, encoding: 'utf8', input: '' });
    return { said: r.stdout + r.stderr, code: r.status };
  };
  return {
    at,
    read: (file: string) => readFileSync(at(file), 'utf8'),
    write(file: string, content: string | Uint8Array) { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), content); },
    /** Runs `npm run artwork -- …` there. */
    run: (...words: string[]) => command('scripts/artwork.ts', words),
    /** Runs `npm run new -- "…"` there. */
    start: (title: string) => command('scripts/new-essay.mjs', [title]),
    /** A module of the copy, which looks for files there and not here. */
    load: <T>(file: string) => import(pathToFileURL(at(file)).href) as Promise<T>,
  };
}

/**
 * The whole site in a folder of its own, with these essays and no others. It
 * sits inside the project, where git ignores it and Astro still finds the
 * packages, and keeps its own caches.
 */
export function website(t: TestContext, essays: Record<string, string>) {
  mkdirSync(join(PROJECT, 'test-results'), { recursive: true });
  const folder = mkdtempSync(join(PROJECT, 'test-results/sage-site-')), at = (file: string) => join(folder, file);
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  for (const part of ['src', 'public', 'astro.config.mjs', 'package.json', 'tsconfig.json']) cpSync(join(PROJECT, part), at(part), { recursive: true, filter: (f) => !/[\\/]src[\\/](content[\\/]essays|data)([\\/]|$)/.test(f) });
  for (const file of ['src/data/artwork-manifest.json', ...Object.keys(essays).map((name) => `src/content/essays/${name}`)]) {
    mkdirSync(dirname(at(file)), { recursive: true });
    writeFileSync(at(file), essays[file.slice('src/content/essays/'.length)] ?? '{ "version": 1, "essays": {} }\n');
  }
  return {
    at,
    read: (file: string) => readFileSync(at(file), 'utf8'),
    write(file: string, content: string | Uint8Array) { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), content); },
    /** Every file under a folder, by its path from there. */
    list: (part: string) => readdirSync(at(part), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => relative(at(part), join(f.parentPath, f.name)).replaceAll('\\', '/')).sort(),
    /** Runs `astro build` there, as on your computer or as on a build server. */
    build(where: 'computer' | 'server') {
      const env = { ...process.env, SITE_URL: 'https://example.com', ASTRO_TELEMETRY_DISABLED: '1', VERCEL: '', CI: where === 'server' ? '1' : '' };
      const r = spawnSync(process.execPath, [join(PROJECT, 'node_modules/astro/bin/astro.mjs'), 'build'], { cwd: folder, encoding: 'utf8', env });
      return { said: r.stdout + r.stderr, code: r.status };
    },
  };
}

export const page = (front: string, body = 'Text.') => `---\n${front.trim()}\n---\n\n${body}\n`;
