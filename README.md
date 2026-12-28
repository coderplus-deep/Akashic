# Akashic

*An archive of endless curiosity.* An independent publication by Deep Patwa.

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/S8N52DAY2N)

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
   - `<Photo name="my-picture.jpg" alt="…" narrow>` – a picture inside a `Figure`. Save the file in `src/assets/figures/` (about 1600 pixels wide); the build makes the smaller copies. Use `narrow` for tall pictures. Only use pictures you may publish (public domain or CC0 is simplest), and put the maker, source and rights in the figure's caption.
   - `<Bars items={[{ label, value, text }]} highlight={1} />` – a bar chart inside a `Figure`. `text` is the value as printed; `highlight` picks the gold bar.
   - `<Dots total={40} filled={14} alt="…" />` – a count shown as dots, inside a `Figure`.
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

## Star ratings

Every essay ends with five stars that fill with gold when a reader rates it. The rating is remembered on their own device only; there is no shared average. The Firestore rules still hold a switched-off design for shared emoji reactions, which the stars replaced (see docs/accounts.md).

## Reader accounts

Readers can create an optional account with email and password or Google. It runs on Firebase's free Spark plan. **[docs/accounts.md](docs/accounts.md)** has the Firebase Console steps, the data model, the security rules and how to test. Without the settings in `.env`, the site works normally and accounts stay hidden on the live site.

An essay's file name is its permanent ID. Do not rename the file after publishing: links, saved lists and ratings point to it. If you have to, bring the artwork along with `npm run artwork -- rename <old> <new>`.

## Feedback form

`/feedback` sends readers' notes to your inbox through [Web3Forms](https://web3forms.com). The free plan covers 250 a month. There is no server or database.

1. On web3forms.com, create an access key with the email address that should receive the notes. The key is emailed to you. It is public by design: it can only send mail to that address.
2. In Vercel, open **Settings → Environment Variables**, add the key as `PUBLIC_WEB3FORMS_KEY` and redeploy.

Without the key, the header has no Feedback link, the footer shows the old email link and `/feedback` offers email instead. The topics are the `TOPICS` list in `src/lib/feedback/letter.ts`.

A name is required and an email address is optional. RORY sits beside the heading and leans in while the reader types (moods `listen` and `attend`), and a paper plane flies across the thank-you page (`src/components/PaperPlane.astro`).

Web3Forms keeps a copy of each note for up to three years by default. Section 6 of the Privacy Policy says so: change both together.

## Policy pages

Privacy, Terms, Disclaimer, Editorial Policy and Copyright live in `src/content/policies/` as Markdown. The file name is the page's address. When you change the text, change `updated` in the frontmatter too: it is the "Last updated" date readers see. The footer row is the `POLICIES` list in `src/consts.ts`.

The Privacy Policy describes what this code does. Update it **before** adding analytics, ads, a newsletter, comments, embeds or anything else that stores or sends reader data.

## Going live on Vercel (free)

1. Sign in at [vercel.com](https://vercel.com) with GitHub and choose the **Hobby** plan.
2. **Before importing anything**, open **Team Settings → Data Preferences** and opt out of AI training. It is on by default for Hobby, and data that has already been shared cannot be recalled.
3. Choose **Add New → Project** and import this repository. Vercel detects Astro, so keep the build settings. The project name becomes the address, for example `akashic-something.vercel.app`.
4. On the same screen, open **Environment Variables** and add the four `PUBLIC_FIREBASE_…` values from your `.env`. Without them the site works, but without accounts.
5. Press **Deploy**.
6. Follow Part 3 of [docs/accounts.md](docs/accounts.md) so sign-in works on the live address.

After that, every merge into `main` updates the live site by itself.

- **Address.** The build asks Vercel for the site's address and uses it for canonical links, RSS, the sitemap and preview images. If you change the address or add a domain, redeploy once. Set `SITE_URL` only to override it.
- **Private repository.** On Hobby, Vercel builds a commit in a private repository only if its author owns the Vercel account. Pull requests you merge yourself on GitHub count as yours. Previews of branches written by someone else, Claude included, are refused, which does not affect the live site.
- **Money.** Hobby is for personal, non-commercial use, so ads or sponsorship are likely to need a paid plan. Update the Privacy Policy first.
- The starter entries in `src/content/essays/` (marked `placeholder: true`) are drafts, so only `npm run dev` shows them. Delete the three `placeholder-*.md` files when you like. `how-an-akashic-essay-is-built.mdx` is worth keeping as a pattern to copy from.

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

Moods are `idle`, `name`, `email`, `password`, `reveal`, `error`, `loading`, `success`, `listen` and `attend`. Add or adjust them in `src/lib/fox/fox.ts`. It arrives already drawn, follows the light and dark themes, rests when it is off screen, and keeps still for readers who ask for less motion.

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
