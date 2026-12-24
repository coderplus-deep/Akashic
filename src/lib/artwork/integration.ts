import type { AstroIntegration, AstroIntegrationLogger } from 'astro';
import { join, relative } from 'node:path';
import { type Catalogue, ESSAYS, readEssays } from './catalogue.ts';
import { tidy } from './images.ts';
import { MANIFEST_FILE, type Piece, formerName, loadManifest, record, saveManifest, settle } from './manifest.ts';
import { ROOT } from './paths.ts';

/**
 * Joins the engine to Astro's own commands, so there is nothing extra to run.
 *
 * `npm run dev` saves the artwork of each published essay a few seconds after
 * its file settles, and adds a private page at /sage that shows and explains
 * every piece. `npm run build` saves what is still missing. On a build server
 * nothing is written: it draws from the saved choices, and says so if one is
 * missing.
 */

/** A server that builds the site cannot commit to git, so whatever it wrote would be lost. */
const onServer = () => Boolean(process.env.CI || process.env.VERCEL);
const about = (p: Piece) => `"${p.essay.title}": ${p.recipe.reason}. ${p.recipe.style}, ${p.recipe.palette}`;

function report(log: AstroIntegrationLogger, { problems }: Catalogue): void {
  for (const { file, text } of problems) log.warn(`${file}: ${text}`);
}

export default function sage(): AstroIntegration {
  return {
    name: 'akashic-sage',
    hooks: {
      'astro:config:setup': ({ command, injectRoute, logger }) => {
        if (command === 'build') {
          const list = readEssays(), manifest = loadManifest(), pieces = settle(list.essays, manifest), next = record(manifest, pieces);
          if (list.problems.length) throw new Error(`Akashic SAGE found a problem in the essays.\n${list.problems.map((p) => `  ${p.file}: ${p.text}`).join('\n')}`);
          if (!next.added.length) return;
          if (onServer()) logger.warn(`${next.added.length === 1 ? 'The artwork of one essay is' : `The artwork of ${next.added.length} essays is`} not saved yet: ${next.added.map((p) => (p.recorded ? `${p.key} (${p.unheld!.for})` : p.key)).join(', ')}. The site still builds, with artwork chosen just now, but a later change could alter it. To save it for good, run "npm run artwork -- sync" on your computer and commit ${MANIFEST_FILE}.`);
          else {
            saveManifest(next.manifest);
            for (const p of next.added) logger.info(`Saved artwork for ${about(p)}.`);
            logger.info(`Commit ${MANIFEST_FILE} together with the essay.`);
          }
        }
        if (command === 'dev') {
          injectRoute({ pattern: '/sage', entrypoint: './src/lib/artwork/gallery/index.astro', prerender: false });
          injectRoute({ pattern: '/sage/print', entrypoint: './src/lib/artwork/gallery/print.ts', prerender: false });
        }
      },

      'astro:server:setup': ({ server, logger }) => {
        const folder = join(ROOT, ESSAYS), told = new Map<string, string>();
        // Say each thing once, not after every keystroke.
        const once = (key: string, text: string, say: (t: string) => void) => { if (told.get(key) !== text) { told.set(key, text); say(text); } };
        const look = () => {
          try {
            const list = readEssays(), manifest = loadManifest(), pieces = settle(list.essays, manifest);
            report({ ...logger, warn: (t: string) => once(t, t, (x) => logger.warn(x)) } as AstroIntegrationLogger, list);
            for (const p of pieces) {
              if (p.drifted) once(`drift ${p.key}`, `The tags of "${p.essay.title}" now suggest something else. Its artwork stays as it is. To choose again: npm run artwork -- reselect ${p.key}`, (t) => logger.info(t));
              else told.delete(`drift ${p.key}`);
            }
            // Wait for at least one tag. An essay without any is saved by the next build, or by "npm run artwork -- sync".
            const next = record(manifest, pieces, (p) => Boolean(p.essay.tags?.length));
            if (list.problems.length || !next.added.length) return;
            const before = next.added.map((p) => [p, p.recorded ? undefined : formerName(p, manifest, list.essays)] as const);
            saveManifest(next.manifest);
            for (const [p, old] of before) {
              logger.info(`Saved artwork for ${about(p)}.`);
              if (old) logger.info(`If "${p.key}" is "${old}" under a new name, bring its artwork along: npm run artwork -- rename ${old} ${p.key}`);
            }
            logger.info(`Commit ${MANIFEST_FILE} together with the essay. All artwork is at /sage while this is running.`);
          } catch (e) { once('failed', (e as Error).message, (t) => logger.warn(t)); }
        };
        let timer: ReturnType<typeof setTimeout> | undefined;
        const soon = (wait: number) => { clearTimeout(timer); timer = setTimeout(look, wait); };
        // Only essays are watched here. The manifest is not, so saving it cannot start another round.
        server.watcher.on('all', (_event: string, file: string) => { if (/\.mdx?$/.test(file) && !relative(folder, file).startsWith('..')) soon(4000); });
        server.httpServer?.once('close', () => clearTimeout(timer));
        soon(500);
      },

      'astro:build:done': async () => { await tidy(); },
    },
  };
}
