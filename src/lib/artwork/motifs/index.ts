import type { Paperwork } from '../styles/press.ts';
import * as figure from './figures.ts';
import * as solid from './solids.ts';
import type { Make } from './solids.ts';

/**
 * The library of subjects, by name. `domains.ts` says which idea uses which.
 * To add one: write a function that returns a Subject, then list it here.
 */
export interface Motif {
  make: Make;
  /** Reads after "an engraving of". */
  name: string;
  /**
   * What the outline is like, which decides the arrangements that suit it.
   * bold: a clear mass. open: thin or lacy. panel: a flat rectangle with its meaning inside.
   */
  shape: 'bold' | 'open' | 'panel';
  /** Arrangements it loses too much in, beyond what its shape rules out. */
  avoid?: readonly string[];
  /** Stands on the ground, so it can throw a shadow along it. */
  stands?: true;
  /** Palette colours for its parts. By default part 1 takes the second colour and part 2 the accent. */
  fills?: Partial<Record<number, 'second' | 'accent'>>;
}

const bold = (make: Make, name: string, more: Partial<Motif> = {}): Motif => ({ make, name, shape: 'bold', ...more });
const open = (make: Make, name: string, more: Partial<Motif> = {}): Motif => ({ make, name, shape: 'open', ...more });
const stands = { stands: true } as const;

export const MOTIFS = {
  abacus: open(solid.abacus, 'an abacus with one bead marked', stands),
  amphora: bold(solid.amphora, 'an old amphora with a missing shard', stands),
  arcade: bold(solid.arcade, 'arches above arches, with a ball in front of one', stands),
  armillary: open(solid.armillary, 'an armillary sphere', stands),
  ballot: bold(solid.ballot, 'a ballot box with a paper going in', stands),
  bankCoin: bold(figure.bankCoin, 'a coin struck with a temple', { fills: { 0: 'second' }, avoid: ['resonance'] }),
  birds: open(figure.birds, 'a flock of geese led by one bird'),
  boat: bold(solid.boat, 'a paper boat', stands),
  book: bold(solid.book, 'an open book with a page turning'),
  bowl: bold(solid.bowl, 'a bowl mended along its cracks', stands),
  bridge: bold(solid.bridge, 'a stone bridge with one keystone marked', stands),
  candle: bold(solid.candle, 'a lit candle', stands),
  cards: bold(solid.cards, 'a house of cards with one card in the air', { ...stands, avoid: ['missing', 'overprint', 'resonance'] }),
  chain: bold(solid.chain, 'a chain with one link marked'),
  chair: open(solid.chair, 'an empty chair', stands),
  chip: open(figure.chip, 'a microchip and its traces'),
  coin: bold(figure.coin, 'a coin struck with an ear of wheat', { fills: { 0: 'second' }, avoid: ['resonance'] }),
  coins: bold(solid.coins, 'stacks of coins, each twice as high as the last', stands),
  columns: bold(solid.columns, 'three stone columns', stands),
  compass: open(solid.compass, 'a pair of compasses drawing an arc', stands),
  cradle: open(solid.cradle, 'a row of hanging balls with one about to strike', stands),
  crates: bold(solid.crates, 'a mountain of shipping crates with one marked', { ...stands, avoid: ['missing'] }),
  crowd: open(solid.crowd, 'a crowd of pegs with one of another colour'),
  dice: bold(solid.dice, 'two dice', stands),
  dome: bold(figure.dome, 'a dome seen from below, open at the top', { avoid: ['resonance'] }),
  dominoes: bold(solid.dominoes, 'a row of falling dominoes', stands),
  door: bold(solid.door, 'a door standing ajar'),
  endgame: bold(solid.endgame, 'a chess king standing over a fallen one', stands),
  eye: { make: figure.eye, name: 'an open eye', shape: 'panel' },
  factory: bold(solid.factory, 'a factory with smoking chimneys', stands),
  fern: open(figure.fern, 'a fern', stands),
  gears: open(solid.gears, 'a train of gear wheels'),
  globe: bold(solid.globe, 'a globe on its stand', stands),
  head: bold(figure.head, 'a head in profile', stands),
  helix: open(solid.helix, 'a double helix'),
  horn: bold(solid.horn, 'a gramophone horn', stands),
  hourglass: bold(solid.hourglass, 'an hourglass', stands),
  houses: bold(solid.houses, 'a block of crowded houses with one roof marked', stands),
  iceberg: bold(solid.iceberg, 'an iceberg, most of it under water'),
  inkblot: bold(figure.inkblot, 'a mirrored inkblot'),
  key: bold(solid.key, 'an old key with a digital bit', stands),
  knot: bold(solid.knot, 'an endless knot'),
  labyrinth: bold(solid.labyrinth, 'a circular labyrinth'),
  ladder: open(solid.ladder, 'a ladder with rungs missing', stands),
  lighthouse: bold(solid.lighthouse, 'a lighthouse on a rock', stands),
  moon: bold(figure.moon, 'the moon', { avoid: ['resonance'] }),
  mortar: bold(solid.mortar, 'a mortar and pestle', stands),
  network: open(solid.network, 'two webs joined at a single point'),
  orbit: open(solid.orbit, 'three open rings around a star'),
  polyhedron: bold(solid.polyhedron, 'a hollow polyhedron with a sphere inside'),
  punchcard: { make: figure.punchcard, name: 'a fan of punched cards', shape: 'panel' },
  quill: open(figure.quill, 'a quill drawing a line', stands),
  radiolarian: bold(solid.radiolarian, 'a microscopic shell with long spines'),
  ruin: bold(solid.ruin, 'a ruined temple', stands),
  scales: open(solid.scales, 'a pair of scales, tipping', stands),
  seal: bold(figure.seal, 'a wax seal', { fills: { 0: 'accent' }, avoid: ['missing', 'resonance'] }),
  shell: bold(figure.shell, 'a nautilus shell cut in half'),
  sprout: open(figure.sprout, 'a seedling and its roots'),
  stairs: open(solid.stairs, 'a spiral staircase', stands),
  strata: bold(solid.strata, 'a block of ground cut to show its layers'),
  town: open(figure.town, 'the plan of a town'),
  tree: open(figure.tree, 'a branching tree with one fruit', stands),
  tribar: bold(figure.tribar, 'an impossible triangle'),
  valve: bold(solid.valve, 'a glass radio valve', { ...stands, avoid: ['missing', 'resonance'] }),
  vase: bold(figure.vase, 'a vase that is also two faces'),
  weave: { make: figure.weave, name: 'a piece of weaving with one bright thread', shape: 'panel', avoid: ['missing', 'resonance'] },
} satisfies Record<string, Motif>;

export type MotifId = keyof typeof MOTIFS;
export const MOTIF_IDS = Object.keys(MOTIFS) as MotifId[];
export const isMotif = (id: string): id is MotifId => Object.hasOwn(MOTIFS, id);
export const motifOf = (id: string): Motif => (MOTIFS as Record<string, Motif>)[id]!;
export type { Paperwork };
