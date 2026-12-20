# Akashic

*An archive of endless curiosity.* An independent publication by Deep Patwa.

Built with [Astro](https://astro.build), TypeScript, Tailwind CSS, MDX and Content Collections. Every page is static HTML, so it runs free on Vercel's Hobby plan.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install        # once
npm run dev        # open http://localhost:4321
```

The dev server reloads as you edit. Drafts are visible in dev only.

## Publishing an essay

1. **Create the file.** `npm run new -- "Title of the essay"` makes `src/content/essays/title-of-the-essay.mdx` with the frontmatter filled in and `draft: true`.
2. **Fill in the frontmatter** (the block between the `---` lines):

   | Field | What it does |
   | --- | --- |
   | `title` | The headline. |
   | `description` | One or two sentences for lists, search, RSS and link previews (max 220 characters). |
   | `pubDate` | Publication date, `YYYY-MM-DD`. Add `updatedDate` when you correct an essay. |
   | `field` | One of `science`, `mathematics`, `technology`, `finance`, `economics`, `philosophy`, `society`. |
   | `tags` | Free-form, e.g. `[probability, history]`. |
   | `artwork` | The generated illustration: `orbit`, `lattice`, `wave`, `ledger`, `spiral` or `grid`. |
   | `featured` | `true` puts the essay in the homepage's featured band (the newest featured one wins). |
   | `draft` | `true` hides it from the live site. |

   If a field is wrong, `npm run dev` or `npm run build` shows an error that names it.
3. **Write.** Ordinary Markdown works: `## headings` (they build the contents list), `*italic*`, `**bold**`, links, lists, tables, footnotes (`text[^1]` … `[^1]: note`), and maths (`$e^{i\pi}+1=0$` inline, `$$ … $$` on its own lines).
4. **Use components** when you need them, by importing them at the top of the `.mdx` file. `src/content/essays/how-an-akashic-essay-is-built.mdx` shows every one:
   - `Figure` – a framed figure with number, caption and source.
   - `Callout` – a side note box.
   - `Cite` + `References` – numbered citations linked to a reference list.
   - `Artwork` – an extra generated illustration.
   - `OrbitExplainer` – an example interactive React explainer. Add `client:visible` so it loads only when scrolled into view. New explainers go in `src/components/islands/`.
5. **Check it.** `npm run build` must finish without errors. Optionally `npm run check` and `npm run lint`.
6. **Publish.** Set `draft: false`, then commit and push:
   ```bash
   git add .
   git commit -m "Publish: Title of the essay"
   git push
   ```
   Once the repo is connected to Vercel, every push to `main` deploys automatically. RSS, sitemap, search index and the social preview image update on their own.

## Before launch

- Delete the four starter entries in `src/content/essays/` (they are marked `placeholder: true` and show a "Placeholder" badge).
- Write your bio in `src/pages/about.astro`.
- Add social links in `src/consts.ts` (empty ones are hidden).

## Deploying to Vercel (free)

1. Sign in at vercel.com with GitHub and choose **Add New → Project**, then import this repository. Vercel detects Astro; keep the defaults.
2. Under **Settings → Environment Variables**, add `SITE_URL` with your final address (for example `https://akashic.vercel.app`). It is used for canonical links, RSS, the sitemap and preview images.
3. Deploy. No paid services are needed.

## Project map

```
src/
  content/essays/     ← your essays (.md or .mdx)
  content.config.ts   ← the frontmatter rules
  consts.ts           ← site name, tagline, fields, nav, social links
  components/         ← Header, Footer, Logo, Artwork, OrbitHero…
  components/mdx/     ← components for use inside essays
  components/islands/ ← interactive React pieces
  layouts/            ← BaseLayout (every page), EssayLayout (articles)
  pages/              ← routes: /, /essays, /archive, /fields/*, /about, /search, rss.xml, og images
  styles/global.css   ← colours, fonts, reading typography
```

## Design notes

- Colours: light `#F9F8F4 / #EEECE5 / #202526 / accent #82642D`; dark `#101315 / #191E22 / #EEE8DA / accent #C5AB79`. Body and muted text pass WCAG AA in both themes.
- Type: Newsreader for editorial text, Geist for interface, Geist Mono for metadata. All fonts are self-hosted.
- Motion stays within 150–350 ms for interface transitions. Orbit lines draw once on the homepage; reading pages have no continuous animation. Everything respects `prefers-reduced-motion`.
- The theme switch cycles System → Light → Dark and remembers the choice.
