import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The project folder, found from this file when run as source and from the working folder once Astro has bundled it. */
const near = new URL('../../../', import.meta.url);
export const ROOT = existsSync(new URL('src/lib/artwork/generator.ts', near)) ? fileURLToPath(near) : `${process.cwd()}/`;
