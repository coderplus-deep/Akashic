import type { APIRoute, GetStaticPaths } from 'astro';
import { getEssays } from '../../lib/essays';
import { renderOg } from '../../lib/og';
import { FIELDS, SITE } from '../../consts';

export const getStaticPaths: GetStaticPaths = async () => {
  const essays = await getEssays();
  return [
    { params: { slug: 'default' }, props: { title: SITE.tagline, kicker: 'An independent publication' } },
    ...essays.map((e) => ({ params: { slug: e.id }, props: { title: e.data.title, kicker: FIELDS[e.data.field].label } })),
  ];
};

export const GET: APIRoute = async ({ props }) => {
  const png = await renderOg(props as { title: string; kicker: string });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
