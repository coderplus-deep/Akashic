import { getCollection, type CollectionEntry } from 'astro:content';

export type Essay = CollectionEntry<'essays'>;

/** Published essays, newest first. Drafts show only in `npm run dev`. */
export async function getEssays(): Promise<Essay[]> {
  const all = await getCollection('essays', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export function readingTime(body: string | undefined): number {
  const words = (body ?? '')
    .replace(/^import .*$/gm, '')
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 225));
}

export function formatDate(d: Date, style: 'long' | 'short' = 'long') {
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: style === 'long' ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** Related essays: same field first, then shared tags. */
export function related(current: Essay, all: Essay[], n = 3): Essay[] {
  return all
    .filter((e) => e.id !== current.id)
    .map((e) => ({
      e,
      score:
        (e.data.field === current.data.field ? 3 : 0) +
        e.data.tags.filter((t) => current.data.tags.includes(t)).length,
    }))
    .sort((a, b) => b.score - a.score || b.e.data.pubDate.valueOf() - a.e.data.pubDate.valueOf())
    .slice(0, n)
    .map((x) => x.e);
}
