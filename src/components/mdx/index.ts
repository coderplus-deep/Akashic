/**
 * Article components available in every essay without importing them.
 * (Passed to <Content components={…}> in src/pages/essays/[...slug].astro.)
 */
import Callout from './Callout.astro';
import Cite from './Cite.astro';
import CodeBlock from './CodeBlock.astro';
import Explain from './Explain.astro';
import Figure from './Figure.astro';
import Quote from './Quote.astro';
import References from './References.astro';
import Sidenote from './Sidenote.astro';
import Table from './Table.astro';
import Timeline from './Timeline.astro';
import Artwork from '../Artwork.astro';

export const articleComponents = { Callout, Cite, CodeBlock, Explain, Figure, Quote, References, Sidenote, Table, Timeline, Artwork };
