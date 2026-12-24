import { type Motif, motifOf } from './motifs/index.ts';
import type { Proof } from './primitives.ts';
import type { Rand } from './seed.ts';
import { ledgerToPixels } from './styles/archival.ts';
import { celestialDial, coinErosion } from './styles/engraving.ts';
import { coinsToCells } from './styles/geometric.ts';
import { noiseToForm } from './styles/halftone.ts';
import { PRESSES } from './styles/index.ts';
import { waveDrift } from './styles/mathematical.ts';
import { coinShadow, offsetProfiles } from './styles/minimal.ts';
import { STYLE_IDS, type StyleId } from './types.ts';

/** A picture composed for one idea only, rather than printed by a style. */
export interface Scene { style: StyleId; layout: string; draw: (p: Proof, r: Rand, layout: string) => void; alt: string }

/** By idea. An idea that has one leads with it. */
export const SCENES: Record<string, Scene[]> = {
  'ledger-to-pixels': [
    { style: 'archival-collage', layout: 'seam', draw: ledgerToPixels, alt: 'A ruled ledger page breaking into square pixels, crossed by a rising curve with one red point where the two meet.' },
    { style: 'minimal', layout: 'coin-shadow', draw: coinShadow, alt: 'A struck coin whose shadow falls as square pixels, one of them marked.' },
    { style: 'geometric', layout: 'curve', draw: coinsToCells, alt: 'Rows of small round coins that grow along a rising curve until they are square cells. One stays a coin.' },
  ],
  'coin-erosion': (['night', 'falling'] as const).map((layout) => ({ style: 'engraving', layout, draw: coinErosion, alt: 'An engraved coin with an ear of wheat, struck again and again, each impression smaller and more worn than the last.' })),
  'noise-to-form': [{ style: 'halftone', layout: 'eye', draw: noiseToForm, alt: 'Loose dots falling into order until they form an eye, with one bright square beside the pupil.' }],
  'wave-drift': [{ style: 'mathematical', layout: 'chart', draw: waveDrift, alt: 'Two bundles of fine waves crossing on chart recorder paper, with a mark where they agree.' }],
  'offset-profiles': [{ style: 'minimal', layout: 'pair', draw: offsetProfiles, alt: 'The same head printed twice, slightly apart, both missing a circle that only the second partly fills.' }],
  'celestial-dial': [{ style: 'engraving', layout: 'cropped', draw: celestialDial, alt: 'A large astrolabe running off the page, its rule pointing at a single star in an empty sky.' }],
};
export const sceneFor = (idea: string, style: string, layout: string) => SCENES[idea]?.find((s) => s.style === style && s.layout === layout);

/** Arrangements that lose a thin outline, or a flat panel that has none. */
const UNSUITED: Record<Motif['shape'], readonly string[]> = {
  bold: [],
  open: ['missing', 'interference', 'resonance', 'boundary', 'terrain'],
  panel: ['divergence', 'orbits', 'shadow', 'eclipse', 'boundary', 'terrain'],
};

export type Arrangement = `${StyleId}/${string}`;
/** Every arrangement in which a subject reads well. Each style has at least one for every subject. */
export function arrangements(motif: string): Arrangement[] {
  const { shape, stands, avoid = [] } = motifOf(motif);
  return STYLE_IDS.flatMap((style) => PRESSES[style].layouts
    .filter((layout) => !UNSUITED[shape].includes(layout) && !avoid.includes(layout) && (layout !== 'shadow' || stands))
    .map((layout): Arrangement => `${style}/${layout}`));
}
/** Arrangements with room for a second subject. */
export const PAIRED: readonly Arrangement[] = ['archival-collage/overlay', 'minimal/shadow'];
