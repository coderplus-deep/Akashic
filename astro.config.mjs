// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { unified } from '@astrojs/markdown-remark';
import rehypeTables from './src/lib/rehype-tables.mjs';
import sage from './src/lib/artwork/integration.ts';

// Set SITE_URL in Vercel (Project → Settings → Environment Variables) once you
// have a domain. It is used for canonical links, the sitemap, RSS and OG images.
const site = process.env.SITE_URL ?? 'https://akashic.vercel.app';

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'ignore',
  // Hides Astro's floating toolbar during local development. It never ships to the live site.
  devToolbar: { enabled: false },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  integrations: [sage(), mdx(), react(), sitemap({ filter: (page) => !/\/(sign-in|register|reset-password|account|auth\/action|meet-rory)\/?$/.test(page) })],
  markdown: {
    processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex, rehypeTables] }),
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark-dimmed' } },
  },
  vite: { plugins: [tailwindcss()] },
});
