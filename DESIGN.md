# DESIGN.md: Akashic

*An archive of endless curiosity.* This file tells AI coding and design agents how Akashic looks and feels. It follows the DESIGN.md format from [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md). The source of truth for values is `src/styles/global.css`; if the two ever disagree, the CSS wins and this file should be updated.

## Overview

An independent editorial publication on science, mathematics, technology, finance, economics, philosophy and society. The identity blends contemporary editorial typography, astronomical geometry (orbits, ellipses, star fields) and the feel of historical scientific manuscripts. It should read like a well-set printed journal, not a SaaS product: generous whitespace, hairline rules, restrained gold accents, original line illustrations.

**Never:** stock SaaS styling, rows of rounded cards, purple gradients, glassmorphism, generic icon tiles, ornamental filler, invented statistics, invented facts, sources or articles.

## Colors

Two themes, switched with `data-theme` on `<html>` (light, dark; follows the device until the reader chooses). Always use the CSS variables or the Tailwind names (`bg`, `surface`, `fg`, `muted`, `faint`, `rule`, `accent`), never raw hex in components.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F9F8F4` | `#101315` | Page background (paper / night sky) |
| `--surface` | `#EEECE5` | `#191E22` | Quiet panels, sidebars, code |
| `--fg` | `#202526` | `#EEE8DA` | Body and headings |
| `--muted` | `#5B5F5C` (6.3:1) | `#A7A398` (7.6:1) | Metadata, secondary text |
| `--faint` | `#8B8D86` | `#5D5F5C` | Decorative lines only, never text |
| `--rule` | `#D9D6CC` | `#2A3035` | Hairlines and borders |
| `--accent` | `#82642D` (5.4:1) | `#C5AB79` (8.8:1) | Links, drop caps, list markers, focus, orbit bodies |
| `--accent-soft` | accent at 14% | | Faint highlights |

Selection is accent background with bg-coloured text. The accent is used sparingly: one gold element per view region is usually enough. Light mode must stay clean: no muddy or cloudy patches; texture is fine gold stippling, not blur.

## Typography

| Role | Family | Notes |
|---|---|---|
| Editorial, headings, essay body | Newsreader Variable (fallback Source Serif 4, Georgia) | Headings weight 400, tracking -0.015em, `text-wrap: balance` |
| UI, navigation, controls | Geist Variable | |
| Metadata, labels, dates, tags | Geist Mono Variable | The `meta` utility: 0.72rem, uppercase, tracking 0.08em, muted |

RORY's name, and nothing else, is set in Caprasimo and `--rory` (orange, `#AD4916` light, `#F0924C` dark) with the `rory` class.

Newsreader stays the display face (Cormorant Garamond was tried and rejected).

- Essay title: `clamp(2.5rem, 1.6rem + 4.2vw, 4.75rem)`, line-height 1.02.
- Prose: 18 to 20px fluid, measure `29em` (about 65 to 72 characters). h2 1.6em, h3 1.25em italic, h4 in Geist 600 small.
- First paragraph of an essay gets an accent drop cap (3.4em).
- Unordered lists use small hollow accent circles (orbits), ordered lists mono accent numerals, `hr` is a centred `∗ ∗ ∗` in accent.
- Links in prose: fg text with a 1px accent underline, 3px offset, thickening to 2px on hover.

## Layout

- Container: the `shell` utility, max 76rem, inline padding `clamp(1.25rem, 4vw, 2.5rem)`.
- Editorial, asymmetrical grids: a featured essay with artwork, then an uneven list of recent essays and fields. Prefer rules and whitespace over boxes.
- Essay pages: centred reading column, table of contents and sidenotes in the margins on wide screens, a sticky contents bar on phones.
- Mobile first. Check every change at 375, 768 and 1440px in both themes.

## Elevation and surfaces

Flat. Depth comes from hairline `--rule` borders, `--surface` panels and layered, subtle texture (stippling, star fields), not shadows. Section backgrounds blend into each other with no hard edges. Corners are square or nearly so (2px on focus rings).

## Components

Site: `Header` (wordmark, Essays, About and Feedback centred on the page, Search, theme switch; on scroll the wordmark slides into the monogram, and on wider screens the links hide going down and return going up), `Footer` (author credit, LinkedIn, GitHub and RSS as icons only, contact, back to top), `Logo` (orbital A monogram), `OrbitHero`, `FeaturedEssay`, `EssayRow`, `FieldsList`, `Cover` (an essay's artwork, see below), `TableOfContents`, `ThemeToggle`, `PageIntro`.

MDX, available in essays without imports: `Bars`, `Callout`, `Cite`, `CodeBlock`, `Dots`, `Explain`, `Figure`, `Photo`, `Quote`, `References` (Sources side panel), `Sidenote`, `Table`, `Timeline`. Reuse these before inventing new patterns.

Figures inside essays: charts use `--faint` with one `--accent` mark and print each value. Pictures are public domain or CC0, with the source and rights in the caption. Drawings made for one essay live in `src/components/mdx/drawings`.

Essay end: `Rating` (five outlined stars; a yellow gradient, the only yellow on the site, rises inside them when the reader rates).

Feedback page: a ruled manuscript sheet to write on, in Newsreader, with topics as open orbits that fill when chosen. RORY listens beside the heading, the button shows one swinging wave while it sends, and the thank-you page has a paper plane that draws a dotted trail once.

About page: `Atmosphere`, `BookOfStars`, `Constellation` (centrepiece), `Signature` (autograph replay).

Icons: Lucide, single consistent stroke weight. Illustrations inside essays (`Artwork`) are original line art in fg and accent.

## Essay artwork

Every essay has one piece of artwork, drawn from its tags by Akashic SAGE (`src/lib/artwork`, guide in `docs/artwork.md`) and shown with `Cover.astro` in four placements: 1:1 in lists, 16:9 in the featured slot and above the first paragraph on phones, 2.4:1 above the first paragraph elsewhere, 1200 × 630 for link previews. Always a hairline `--rule` border, square corners, no caption, no text in the picture.

- Look: a printmaker's proof. Engraving lines, halftone dots, cut paper, chart and map lines, on paper with fine grain. Never photographs, AI images, gradients, glows or glossy 3D.
- One idea per piece, one subject with a strong outline, generous empty space, and exactly one small detail in the accent colour of its palette.
- Two to four colours from a named palette (`src/lib/artwork/palettes.ts`). They do not change with the theme: the artwork is an object lying on the page.
- Recompose for each shape. Never crop or stretch one placement into another.
- New drawings go into the engine as TypeScript, and published pieces must not change (see "Change how it draws" in the guide).

## Motion

- Transitions 150 to 350ms with `--ease-out-soft` (`cubic-bezier(0.22, 1, 0.36, 1)`). Page view transitions 260ms.
- Allowed: nav underline grow (`link-underline`, 250ms), short slide-and-fade reveals (`data-reveal`, 18px), clip reveals, SVG path drawing for orbits, and in the hero the rings turning clockwise (90 s a turn) while the ball orbits by gravity (`orbit-physics.ts`).
- Content is visible without JavaScript. Reveals must never make readers wait.
- No scroll hijacking and no continuous distracting motion on reading pages.
- `prefers-reduced-motion` turns all of it off and shows the final state.

## Accessibility

Body text at least 4.5:1 in both themes (current values are listed above). Visible 2px accent focus ring with 3px offset. Skip link. Everything reachable by keyboard. Charts and explainers need text alternatives.

## Agent prompt guide

"Build this in Akashic's style": warm paper or night background, Newsreader headings at weight 400, Geist Mono uppercase metadata, a single gold accent, hairline rules instead of cards, orbit and ellipse line motifs, lots of whitespace, quiet 150 to 350ms motion. Use the tokens and components above.
