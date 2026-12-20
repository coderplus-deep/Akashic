import type { APIRoute } from 'astro';
import { getEssays } from '../lib/essays';
import { FIELDS } from '../consts';

export const GET: APIRoute = async () => {
  const essays = await getEssays();
  const index = essays.map((e) => ({
    url: `/essays/${e.id}`,
    title: e.data.title,
    description: e.data.description,
    field: FIELDS[e.data.field].label,
    tags: e.data.tags,
    date: e.data.pubDate.toISOString().slice(0, 10),
    text: (e.body ?? '').replace(/^import .*$/gm, '').replace(/<[^>]+>|[#*_`>$[\]]/g, ' ').replace(/\s+/g, ' ').slice(0, 4000),
  }));
  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } });
};
