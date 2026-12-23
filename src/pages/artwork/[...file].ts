import type { APIRoute, GetStaticPaths } from 'astro';
import { mime } from '../../lib/artwork/images.ts';
import { image } from '../../lib/artwork/pool.ts';
import { type ArtworkFile, files } from '../../lib/artwork/site.ts';

/** Essay artwork, printed while the site is built. Each file's name changes when its picture does. */
export const getStaticPaths: GetStaticPaths = async () => (await files()).map((f) => ({ params: { file: f.path }, props: { ...f } }));

export const GET: APIRoute = async ({ props }) => {
  const { source, slot } = props as ArtworkFile;
  return new Response(new Uint8Array(await image(source, slot)), { headers: { 'Content-Type': mime(slot.type), 'Cache-Control': 'public, max-age=31536000, immutable' } });
};
