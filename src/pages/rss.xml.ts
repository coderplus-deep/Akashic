import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getEssays } from '../lib/essays';
import { SITE } from '../consts';

export async function GET(context: APIContext) {
  const essays = await getEssays();
  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site!,
    items: essays.map((e) => ({
      title: e.data.title,
      description: e.data.description,
      pubDate: e.data.pubDate,
      link: `/essays/${e.id}/`,
      categories: [e.data.field, ...e.data.tags],
      author: SITE.author,
    })),
  });
}
