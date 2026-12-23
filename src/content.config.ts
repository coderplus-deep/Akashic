import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { FIELD_KEYS } from './consts';
import { artworkFields } from './lib/artwork/fields.ts';

const essays = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/essays' }),
  schema: z.object({
    title: z.string(),
    description: z.string().max(220),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    field: z.enum(FIELD_KEYS),
    tags: z.array(z.string()).default([]),
    /** Optional art settings. Leave them out: the tags choose the artwork. See docs/artwork.md. */
    ...artworkFields,
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    /** Marks starter content that should be deleted before launch. */
    placeholder: z.boolean().default(false),
  }),
});

/** Privacy, terms and the other policy pages. The file name is the address. */
const policies = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/policies' }),
  schema: z.object({
    title: z.string(),
    description: z.string().max(220),
    /** Shown as "Last updated". Change it whenever the text changes. */
    updated: z.coerce.date(),
    order: z.number(),
  }),
});

export const collections = { essays, policies };
