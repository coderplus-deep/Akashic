# Essay artwork: Akashic SAGE

SAGE stands for Seeded Artwork Generation Engine. It reads an essay's ordinary tags, chooses an idea that fits them, and draws it: a square for lists, a wide picture for the featured slot, a banner above the first paragraph and a link preview. All of them come from one saved recipe, so every reader sees the same artwork in every place.

It runs on your computer and on the build server while the site is being built. It uses no AI service, no API key and no paid plan, and none of its code reaches a reader's browser.

## Publish an essay

1. `npm run new -- "Traditional vs digital banking"`
2. Give it a few ordinary tags:

   ```yaml
   field: finance
   tags: [banking, digital payments, compounding]
   ```
3. Look at it. With `npm run dev` running, open <http://localhost:4321/sage>. This page exists only on your computer. It shows each essay in all four placements and says why the picture was chosen.
4. Set `draft: false`. A few seconds later the terminal says `Saved artwork for …`. (Without `npm run dev`, the next `npm run build` saves it.)
5. Commit **both** files, the essay and `src/data/artwork-manifest.json`, then push. `git add .` takes care of that.

A draft's artwork follows its tags while you write. Once the essay is published, its artwork is saved and stays as it is: editing the text, the tags or the title, featuring it, or adding other essays does not change it.

## Change one essay's artwork

`<essay>` is the file name without its ending. Commands that change saved artwork first make a before and after picture in `artwork-preview/`, then ask. They touch only the essay you name.

| You want | Do this |
| --- | --- |
| To know why it looks like that | `npm run artwork -- inspect <essay>` |
| A picture file to look at, changing nothing | `npm run artwork -- preview <essay>` |
| Another picture from the same ideas | `npm run artwork -- reroll <essay>`. Run it again for the next one. |
| A choice from the tags as they are now | `npm run artwork -- reselect <essay>` |
| To browse versions and keep one | Open the essay at `/sage`, pick a version, and copy the line it shows, such as `artSeed: 7`, into the frontmatter. The same number always gives that essay the same picture. |
| To try settings from the terminal | `npm run artwork -- preview <essay> --seed 7 --style engraving --palette night-atlas` |
| Your own image | Save it in `public/images/essays/`, then add `cover: /images/essays/my-cover.webp` and `coverAlt: What it shows`. |
| Everything back as it was | `npm run artwork -- reset <essay>` takes these settings out again. The saved artwork is still there. |
| To rename the essay's file | Rename it, then `npm run artwork -- rename <old> <new>`. |
| Full-size PNG files | `npm run artwork -- export <essay>` |

If you do not like where a saved change went, undo the change to `src/data/artwork-manifest.json` in git.

### Settings in the frontmatter

All of these are optional, and an essay normally has none.

| Setting | What it does |
| --- | --- |
| `artSeed` | A whole number, 0 included. Picks another version of the artwork, and always the same one. |
| `artStyle` | Holds it to one style: `archival-collage`, `engraving`, `geometric`, `mathematical`, `halftone`, `minimal` or `cartographic`. |
| `artPalette` | Holds it to one set of colours, listed in `src/lib/artwork/palettes.ts` and shown at `/sage`. |
| `cover`, `coverAlt` | Your own image instead (PNG, JPG, WebP or AVIF, inside `public/`), and what it shows. About 1600 pixels wide or more is best. It is trimmed a little where its shape is close to the place it goes, and otherwise set whole on matching paper. It is never stretched. |
| `artId` | A name for the artwork that does not depend on the file name, such as `banking-01`. Add it before publishing if you expect to rename the file. |

When several apply, your own image wins, then these settings, then the saved artwork. A setting changes only its own part, and removing it brings the saved artwork back.

## Keep the artwork safe between deployments

`src/data/artwork-manifest.json` is the memory. It holds one short recipe for each essay, and the build server draws from it, so a fresh copy of the repository gives the same pictures.

- **Commit it whenever it changes**, together with the essay. It also changes when you give a published essay an `artSeed` or `artStyle`.
- The build server never writes to it, because it cannot commit. If you push an essay without its saved recipe, the site still builds and the build log says which essay is missing. Run `npm run artwork -- sync` on your computer, commit and push.
- If git reports a conflict in it, keep the entries from both sides and delete the lines that git added.
- Finished picture files wait in `node_modules/.astro/artwork`, so that nothing is drawn twice. That folder is only a shortcut. Deleting it loses nothing.

## Teach it a new subject

Tags it does not understand are listed at the top of `/sage` and by `npm run artwork -- inspect`. Everything it knows is in one file, `src/lib/artwork/domains.ts`.

**A new word for something it knows.** Find the meaning in `CONCEPTS` and add the word, in lower case. Plurals, capitals, accents and hyphens are handled.

```ts
time: 'time, clock, calendar, timekeeping, waiting, patience, procrastination',
```

**A new meaning with a picture of its own.** Add a line to `CONCEPTS`, and an entry to `IDEAS` that starts from it:

```ts
// in CONCEPTS
bees: 'bee, beekeeping, honey, beehive, pollination',

// in IDEAS
'full-hive': {
  phrase: 'many small trips, one full store',
  motif: 'polyhedron',                          // what is drawn: see MOTIFS in motifs/index.ts
  fields: ['science', 'society'],               // the first one gives it colours
  from: ['bees', 'community'],                  // meanings that lead here, closest first
  together: [['bees', 'economy']],              // combinations that win outright (optional)
  lean: ['engraving/section', 'geometric/shift'], // arrangements that suit it, best first
},
```

Saved artwork does not move when you do this. Run `npm run artwork -- reselect <essay>` for an essay that should follow the new entry, and `npm run test:artwork` to check that the file still holds together.

## How it chooses

1. **Tags become meanings.** "ML" and "machine learning" are the same thing. Whole words only, so "AI" is never found inside "chair". The longest phrase is read first.
2. **Meanings lead to ideas.** Each tag that fits counts 5, the essay's field 3, a word in the title 2 and one in the description 1. Certain combinations win outright: banking with digital payments becomes a ledger turning into pixels, and money with inflation becomes a coin that wears away.
3. **The idea gets a style, an arrangement and colours** from those that suit it. The seed decides between them. Nearby essays are taken into account, so that two neighbours do not look alike.
4. **Weak or no evidence** falls back to the field, then the title and description, then a neutral picture. There is always a picture.

It looks words up. It does not understand your essay. An ironic title or a word with two meanings can mislead it ("bank" is always money, never a river), and a topic it has no words for gets a picture of its field. One precise tag usually settles it, and `reroll`, `artSeed` or your own image are there for the rest.

The library today: 66 subjects drawn from scratch, 75 ideas, 20 palettes, and seven styles with 24 arrangements between them.

## What it costs

No money: it runs inside the normal build. Measured on a four-core machine with four essays:

| | |
| --- | --- |
| First build, drawing everything | about 20 seconds |
| Later builds, nothing new to draw | 3 seconds |
| Each new essay | about 4 seconds once |
| Files on the server for each essay | 14, together about 0.8 MB |
| What a reader downloads | about 13 KB for a list thumbnail, 20 to 40 KB for a banner on a phone, 70 to 110 KB on a large screen |

Hosting plans limit traffic, so check your plan if the site becomes very popular.

## Change how it draws

Published artwork must not change by accident, so every recipe names the version of the engine that made it. `npm run test:artwork` compares today's drawings with `tests/artwork/version-1.jpg`. If you want to improve a drawing that published essays may already use, keep version 1 as it is, add a version 2 beside it in `generator.ts`, and raise `GENERATOR_VERSION`. Adding a new subject, palette, idea or arrangement does not move published artwork: every recipe is saved, and so is what an essay's `artSeed` or `artStyle` came to (under `held`). A draft is not saved until it is published, so its picture may still change.

| Folder or file | What is in it |
| --- | --- |
| `src/lib/artwork/domains.ts` | words, meanings and ideas |
| `src/lib/artwork/generator.ts` | reading tags, choosing, drawing |
| `src/lib/artwork/manifest.ts` | saved recipes |
| `src/lib/artwork/motifs/`, `styles/`, `scenes.ts` | the subjects, the seven styles, and pictures made for one idea |
| `src/lib/artwork/images.ts`, `pool.ts`, `src/pages/artwork/` | sizes, compression, and the files on the site |
| `src/lib/artwork/integration.ts`, `gallery/` | what `npm run dev` and `npm run build` do, and the private page |
| `src/components/artwork/Cover.astro` | the picture on the site |
| `scripts/artwork.ts` | the commands |

## Credits and rights

Everything in the artwork is drawn by this project's own code. It contains no photographs, scans, stock images, AI images or downloads, so there is nothing to credit. If you ever build in an outside image, check that item's own licence first (public domain or CC0 is simplest), and write down here who made it, its title, where it came from and its rights statement. The same goes for an image you use as a `cover`.
