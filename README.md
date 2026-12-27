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
   | `tags` | Free-form, e.g. `[probability, history]`. They also choose the essay's artwork. |
   | `featured` | `true` puts the essay in the homepage's featured band (the newest featured one wins). |
   | `draft` | `true` hides it from the live site. |

   If a field is wrong, `npm run dev` or `npm run build` shows an error that names it.
3. **Write.** Ordinary Markdown works: `## headings` (they build the contents list), `*italic*`, `**bold**`, links, lists, tables, footnotes (`text[^1]` … `[^1]: note`), and maths (`$e^{i\pi}+1=0$` inline, `$$ … $$` on its own lines). Write money as `\$10 billion`, with the backslash, because a plain `$` starts an equation. If the essay is already written in another file, paste everything except its title and date below the second `---`.
4. **Use components** when you need them. They are available in every `.mdx` essay without importing (only interactive React explainers need an import). `src/content/essays/how-an-akashic-essay-is-built.mdx` shows every one:
   - `<Figure number={1} caption="…" source="…" sourceUrl="…" credit="…" size="column|wide|full">` – a numbered figure with caption and source. `wide` extends into the margin on large screens.
   - `<Table number={1} caption="…" source="…">` – wraps a Markdown table with a caption and source. All tables scroll sideways on phones.
   - `<Callout type="note|key|definition|theorem|proof|example|warning" title="…">` – set-apart passages. `label="…"` overrides the label.
   - `<Explain summary="…">` – an expandable explanation (derivations, background).
   - `<Sidenote>…</Sidenote>` – a margin note on wide screens, tap-to-open on phones. Put it straight after the word it annotates.
   - `<Quote by="…" source="…" href="…">` – an attributed quotation; `<Quote pull>` for a pull quote.
   - `<Timeline items={[{ date, title, text }]} caption="…" />` – a historical timeline.
   - `<Cite id="kepler" n={1} />` + `<References items={[{ id: 'kepler', text: 'Kepler, J. (1609). *Astronomia Nova*.', url, note }]} />` – numbered citations. `References` shows a Sources button at the end of the essay that opens a side panel listing every work; clicking a citation opens the panel at that entry. Add `url` to show an open-in-new-tab button. Number citations in the order the references are listed. If the essay uses ordinary links instead of `<Cite>`, write `<References linked items={…} />` and list the linked works in the order they appear.
   - `<CodeBlock title="file.py">` around a fenced code block adds a file name. Every code block gets a language label and copy button automatically.
   - `<Artwork motif="…" seed="…" />` – an extra generated illustration.
   - Equations: `$…$` inline, `$$…$$` display; number one with `\tag{1}`.
   - Interactive explainers are React components in `src/components/islands/`. Import them and add `client:visible` so they load only when scrolled into view.
5. **Check it.** `npm run build` must finish without errors. Optionally `npm run check` and `npm run lint`. The essay's artwork is at <http://localhost:4321/sage> while `npm run dev` is running.
6. **Publish.** Set `draft: false`, then commit and push:
   ```bash
   git add .
   git commit -m "Publish: Title of the essay"
   git push
   ```
   Once the repo is connected to Vercel, every push to `main` deploys automatically. RSS, sitemap, search index and the social preview image update on their own.

   This commit also holds `src/data/artwork-manifest.json`, which `npm run dev` or `npm run build` updated for the new essay. It is what keeps the artwork the same from now on.

## Essay artwork

Every essay gets its own artwork from its tags: in the lists, in the featured slot, above the first paragraph and in link previews. The engine is called Akashic SAGE, it runs only while the site is being built, and there is nothing to set up. **[docs/artwork.md](docs/artwork.md)** shows how to look at a piece, ask for another one, use your own image, or teach it a new subject.

## Reactions

Every essay ends with emoji reactions (👍, a heart whose colour is picked at random for each reader, 👎, 😂, 🧠). A reader's choice is remembered on their own device only; there are no shared totals yet. The rules for safe shared totals are written and tested, and switched off until that phase (see docs/accounts.md).

## Reader accounts

Readers can create an optional account with email and password or Google. It runs on Firebase's free Spark plan. **[docs/accounts.md](docs/accounts.md)** has the Firebase Console steps, the data model, the security rules and how to test. Without the settings in `.env`, the site works normally and accounts stay hidden on the live site.

An essay's file name is its permanent ID. Do not rename the file after publishing: links, saved lists and reactions point to it. If you have to, bring the artwork along with `npm run artwork -- rename <old> <new>`.

## Policy pages

Privacy, Terms, Disclaimer, Editorial Policy and Copyright live in `src/content/policies/` as Markdown. The file name is the page's address. When you change the text, change `updated` in the frontmatter too: it is the "Last updated" date readers see. The footer row is the `POLICIES` list in `src/consts.ts`.

The Privacy Policy describes what this code does. Update it **before** adding analytics, ads, a newsletter, comments, embeds or anything else that stores or sends reader data.

## Before launch

- In Vercel, open **Team Settings → Data Preferences** and opt out of AI training before the first deploy. Data that has already been shared cannot be recalled.
- Check that the hosting section of the Privacy Policy still matches where the site is hosted. Vercel's Hobby plan is for personal or non-commercial use, so ads or sponsorship are likely to need a paid plan.

- Follow Part 3 of [docs/accounts.md](docs/accounts.md) so sign-in works on the live address.
- The four starter entries in `src/content/essays/` (marked `placeholder: true`) are now drafts, so only `npm run dev` shows them. Delete the three `placeholder-*.md` files when you like. `how-an-akashic-essay-is-built.mdx` is worth keeping as a pattern to copy from.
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
  content/policies/   ← privacy, terms and the other policy pages
  content.config.ts   ← the frontmatter rules
  consts.ts           ← site name, tagline, fields, nav, social links
  components/         ← Header, Footer, Logo, Artwork, OrbitHero…
  components/artwork/ ← Cover, which shows an essay's artwork
  components/mdx/     ← components for use inside essays
  components/islands/ ← interactive React pieces
  components/auth/    ← header account menu and the account forms
  components/fox/     ← the Akashic fox, and the garden beside the account forms
  data/               ← the saved artwork of every essay (commit it, do not edit it)
  lib/artwork/        ← Akashic SAGE, which draws the essay artwork
  lib/accounts/       ← everything that talks to Firebase
  lib/fox/            ← how the fox is drawn, posed and moved
  assets/garden/      ← the paintings, made by scripts/paint-garden
  layouts/            ← BaseLayout (every page), EssayLayout (articles), AuthLayout
  pages/              ← routes: /, /essays, /archive, /fields/*, /about, /search, rss.xml, artwork and og images
  styles/global.css   ← colours, fonts, reading typography
```

## The fox

The Akashic fox is one drawing posed by numbers, so it can take on any mood. To put it on a page:

```astro
import Fox from '../components/fox/Fox.astro';

<Fox mood="error" class="mx-auto w-56" />
```

Moods are `idle`, `name`, `email`, `password`, `reveal`, `error`, `loading` and `success`. Add or adjust them in `src/lib/fox/fox.ts`. It arrives already drawn, follows the light and dark themes, rests when it is off screen, and keeps still for readers who ask for less motion.

A small fox also hides behind the header's Log in and Sign up buttons (`src/components/fox/PeekingFox.astro`). It leans out and smiles when either button is hovered, focused or pressed, using the moods `sneak` and `beam`. Its drawing code loads only at that moment, or when the page is idle on touch screens.

Once a reader logs in, that fox is gone and its head sits in the bottom corner of essays instead, as a reading companion (`src/components/fox/ReadingFox.astro`, moods `read` and `hush`). It keeps still until it is clicked, says "Quiet! I am reading with you..." for two seconds, and leaves when the essay ends.

Readers with an account can meet him properly: "Meet RORY" in the account menu and on the account page (`src/components/fox/MeetRory.astro`) opens `/meet-rory`, a coming soon page. Dots rise from his book and gather into the 🤓, then a planet, π and a pair of scales. The words and layout are in `src/pages/meet-rory.astro`, the drawings in `src/lib/fox/dots.ts` and the movement in `src/lib/fox/book.ts`. Visitors who open the address are sent to log in first.

The garden is painted by code. Change it in `scripts/paint-garden/index.html`, then run `npm run paint`.

## Design notes

- Colours: light `#F9F8F4 / #EEECE5 / #202526 / accent #82642D`; dark `#101315 / #191E22 / #EEE8DA / accent #C5AB79`. Body and muted text pass WCAG AA in both themes.
- Type: Newsreader for editorial text, Geist for interface, Geist Mono for metadata. All fonts are self-hosted.
- Motion stays within 150–350 ms for interface transitions. Orbit lines draw once on the homepage; reading pages have no continuous animation. The garden lives only on the account pages, RORY's book only on his own page, and the header's fox moves only when a reader reaches for its buttons. Everything respects `prefers-reduced-motion`.
- The theme switch flips between light and dark in one click and remembers the choice. Until a reader uses it, the site follows their device.

## Licence

The code is not open source. The code, essays, illustrations, logo and signature are all rights reserved. See [LICENSE](LICENSE).
