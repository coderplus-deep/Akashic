/**
 * Article components available in every essay without importing them.
 * (Passed to <Content components={…}> in src/pages/essays/[...slug].astro.)
 */
import Bars from './Bars.astro';
import Callout from './Callout.astro';
import Cite from './Cite.astro';
import CodeBlock from './CodeBlock.astro';
import Dots from './Dots.astro';
import Explain from './Explain.astro';
import Figure from './Figure.astro';
import Photo from './Photo.astro';
import Quote from './Quote.astro';
import References from './References.astro';
import Sidenote from './Sidenote.astro';
import Table from './Table.astro';
import Timeline from './Timeline.astro';
import LastGlass from './drawings/LastGlass.astro';
import OxToAlpha from './drawings/OxToAlpha.astro';
import TwoWords from './drawings/TwoWords.astro';
import Artwork from '../Artwork.astro';

export const articleComponents = {
  Artwork, Bars, Callout, Cite, CodeBlock, Dots, Explain, Figure, Photo, Quote, References, Sidenote, Table, Timeline,
  // Drawings made for one essay
  LastGlass, OxToAlpha, TwoWords,
};
