// Usage: npm run new -- "My essay title"
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
const title = process.argv.slice(2).join(' ').trim();
if (!title) { console.error('Give a title: npm run new -- "My essay title"'); process.exit(1); }
const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const file = `src/content/essays/${slug}.mdx`;
if (existsSync(file)) { console.error(`${file} already exists`); process.exit(1); }
const today = new Date().toISOString().slice(0, 10);
mkdirSync('src/content/essays', { recursive: true });
writeFileSync(file, `---
title: ${JSON.stringify(title)}
description: One or two sentences that appear in lists, search results and link previews.
pubDate: ${today}
field: science # science | mathematics | technology | finance | economics | philosophy | society
tags: [] # ordinary words, such as [inflation, savings]. They choose the artwork.
draft: true
---

Start writing here.
`);
console.log(`Created ${file} (draft). Set draft: false when it is ready.
Add a few tags and its artwork appears by itself. While "npm run dev" is running, see it at http://localhost:4321/sage`);
