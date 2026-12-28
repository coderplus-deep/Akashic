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

// The site's public address, used for canonical links, the sitemap, RSS and OG images.
// Vercel supplies it during the build: the custom domain if there is one, otherwise the
// project's vercel.app address. SITE_URL overrides it.
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.SITE_URL || (vercelUrl ? `https://${vercelUrl}` : 'http://localhost:4321');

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
