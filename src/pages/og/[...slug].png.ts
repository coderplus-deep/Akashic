import type { APIRoute, GetStaticPaths } from 'astro';
import { renderOg } from '../../lib/og';
import { SITE } from '../../consts';

/** The link preview of every page that is not an essay. Essays use their own artwork: see src/pages/artwork. */
export const getStaticPaths: GetStaticPaths = () => [
  { params: { slug: 'default' }, props: { title: SITE.tagline, kicker: 'An independent publication' } },
];

export const GET: APIRoute = async ({ props }) => {
  const png = await renderOg(props as { title: string; kicker: string });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
