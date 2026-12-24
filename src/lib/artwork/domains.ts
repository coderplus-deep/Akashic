import type { MotifId } from './motifs/index.ts';
import type { PaletteId } from './palettes.ts';
import type { Paperwork } from './styles/press.ts';
import type { StyleId } from './types.ts';

/**
 * What tags mean, and which pictures they lead to. This is the one file to edit
 * when a tag is not understood: see "Teach it a new subject" in docs/artwork.md.
 *
 * SUBJECTS gives each broad subject its colours. CONCEPTS turns words into
 * meanings. IDEAS turns meanings into pictures.
 */

export type Subject =
  | 'technology' | 'economics' | 'philosophy' | 'science' | 'mathematics'
  | 'psychology' | 'society' | 'personal' | 'business' | 'history';

/** The colours each subject leans towards, best first, and the kind of paper it works on. */
export const SUBJECTS: Record<Subject, { palettes: PaletteId[]; paper: Paperwork }> = {
  technology: { palettes: ['cobalt-proof', 'graphite-lime', 'cyanotype', 'sea-glass', 'night-atlas'], paper: 'cards' },
  economics: { palettes: ['sage-parchment', 'oxblood-vellum', 'ochre-charcoal', 'midnight-forest', 'olive-press'], paper: 'ledger' },
  philosophy: { palettes: ['lavender-stone', 'plum-plate', 'oxblood-vellum', 'terracotta-dusk', 'night-atlas'], paper: 'manuscript' },
  science: { palettes: ['mustard-cyan', 'verdigris', 'night-atlas', 'sea-glass', 'cyanotype'], paper: 'polar' },
  mathematics: { palettes: ['mustard-cyan', 'clay-and-sky', 'cobalt-proof', 'solar-plate', 'graphite-lime'], paper: 'graph' },
  psychology: { palettes: ['faded-rose', 'plum-plate', 'lavender-stone', 'terracotta-dusk', 'clay-and-sky'], paper: 'manuscript' },
  society: { palettes: ['brick-and-paper', 'olive-press', 'clay-and-sky', 'solar-plate', 'verdigris'], paper: 'survey' },
  personal: { palettes: ['clay-and-sky', 'terracotta-dusk', 'sea-glass', 'faded-rose', 'night-atlas'], paper: 'manuscript' },
  business: { palettes: ['midnight-forest', 'ochre-charcoal', 'solar-plate', 'verdigris', 'graphite-lime'], paper: 'graph' },
  history: { palettes: ['sepia-gold', 'oxblood-vellum', 'terracotta-dusk', 'verdigris', 'ochre-charcoal'], paper: 'survey' },
};

/** Other names an essay's field may go by. */
export const FIELD_NAMES: Record<string, Subject> = {
  finance: 'economics', money: 'economics', maths: 'mathematics', math: 'mathematics', ai: 'technology', tech: 'technology', engineering: 'science',
  politics: 'society', culture: 'society', psychology: 'psychology', reflection: 'personal', life: 'personal', strategy: 'business', heritage: 'history',
};

/**
 * Every meaning, with the words and phrases that signal it. Write them in lower
 * case; plurals, accents, hyphens and capitals are handled. Longer phrases are
 * read first, so "data protection" is privacy even though "data" is data.
 * A phrase may belong to one meaning only.
 */
export const CONCEPTS: Record<string, string> = {
  /* Money and markets */
  banking: 'bank, banking, banker, neobank, retail banking, traditional banking, central bank, commercial bank, reserve bank, rbi, federal reserve',
  'digital-payments': 'digital payment, digital banking, online banking, mobile banking, net banking, upi, unified payments interface, mobile money, fintech, cashless, cashless economy, digital wallet, contactless, digital currency, digital rupee, e rupee, cbdc, payment',
  compounding: 'compounding, compound interest, compound growth, interest, interest rate, exponential growth, savings, investing, investment, investor, wealth, wealth creation, sip, mutual fund, index fund, long term investing, retirement, retirement planning',
  inflation: 'inflation, purchasing power, cost of living, price, hyperinflation, devaluation, deflation, stagflation, currency depreciation',
  money: 'money, currency, cash, finance, personal finance, financial literacy, coin, rupee, dollar, gold, gold standard',
  markets: 'market, stock market, stock, share market, equity, trading, trader, supply and demand, supply, demand, pricing, free market, option, derivative, bond, bond market, portfolio, asset, valuation, scarcity, opportunity cost, trade off',
  crisis: 'crisis, financial crisis, economic crisis, recession, great depression, crash, market crash, bank run, bank failure, contagion, collapse, bankruptcy, systemic risk, domino effect, chain reaction',
  bubble: 'bubble, speculation, speculative bubble, hype, mania, tulip mania, crypto, cryptocurrency, bitcoin, ethereum, nft, ponzi scheme, fraud, scam',
  trade: 'trade, international trade, free trade, trade war, tariff, export, import, globalisation, globalization, supply chain, logistics, shipping, protectionism, e commerce, ecommerce, retail, consumerism',
  agriculture: 'agriculture, farming, farmer, food, food security, harvest, crop, wheat, grain, rural economy, rural development, green revolution',
  debt: 'debt, loan, credit, credit score, credit card, mortgage, borrowing, lending, leverage, microfinance, sovereign debt, public debt',
  blockchain: 'blockchain, distributed ledger, smart contract, web3, decentralisation, decentralization, defi',
  housing: 'housing, housing market, real estate, property, rent, home ownership, landlord',
  risk: 'risk, risk management, insurance, uncertainty, gambling, luck, odds, black swan, hedging',
  inequality: 'inequality, income inequality, wealth gap, poverty, class, social class, social mobility, privilege, meritocracy, caste',
  labour: 'labour, labor, labour market, work, job, employment, unemployment, wage, gig economy, workplace, career, union, future of work',
  accounting: 'accounting, bookkeeping, audit, balance sheet, financial statement, tax, taxation, income tax, gst, budget, budgeting, fiscal policy, public finance, government spending',
  economy: 'economy, economics, macroeconomics, microeconomics, gdp, economic growth, economic policy, monetary policy, capitalism, socialism, development economics, indian economy, welfare, subsidy',

  /* Machines and information */
  ai: 'ai, artificial intelligence, machine learning, ml, deep learning, neural network, neural net, llm, large language model, language model, computer vision, generative ai, gen ai, chatgpt, transformer, reinforcement learning, ai agent, agentic ai, agi, superintelligence',
  automation: 'automation, robot, robotics, autonomous vehicle, self driving, self driving car, drone, assembly line',
  computing: 'computing, computer, computer science, computation, supercomputer, turing machine, alan turing, punch card, mainframe, operating system, linux',
  software: 'software, programming, coding, code, programming language, software engineering, developer, open source, web development, compiler, debugging, api, git, devops, c++, c#, python, javascript, typescript, rust, java',
  data: 'data, big data, data science, database, analytics, data analysis, dataset, spreadsheet, information, information theory',
  algorithm: 'algorithm, sorting, search algorithm, recommendation, recommendation system, optimisation, optimization, dynamic programming',
  electronics: 'electronics, circuit, transistor, amplifier, analogue, analog, vacuum tube, microcontroller, arduino, embedded system, oscilloscope, electrical engineering, electricity',
  chips: 'chip, microchip, semiconductor, processor, cpu, gpu, silicon, moores law, integrated circuit, hardware, nvidia',
  internet: 'internet, world wide web, web, network, networking, social network, social media, platform, connectivity, 5g, telecom, telecommunication, cloud, cloud computing, network effect',
  security: 'security, cybersecurity, cyber security, encryption, cryptography, password, hacking, hacker, malware, authentication, zero trust',
  privacy: 'privacy, data protection, data privacy, anonymity, gdpr, tracking, cookie, consent',
  surveillance: 'surveillance, facial recognition, cctv, monitoring, attention economy, screen time',
  energy: 'energy, renewable energy, solar power, wind power, nuclear energy, nuclear power, power grid, battery, fusion, oil, fossil fuel, electric vehicle',
  engineering: 'engineering, mechanical engineering, civil engineering, engine, machine, mechanism, manufacturing, 3d printing, invention, inventor, technology, innovation',
  infrastructure: 'infrastructure, railway, transport, transportation, public transport, road, traffic',
  space: 'space, space exploration, spaceflight, rocket, satellite, isro, nasa, spacex, moon landing, mars, chandrayaan',

  /* Nature */
  astronomy: 'astronomy, star, stargazing, night sky, telescope, constellation, planet, astrolabe, navigation by stars, solar system, eclipse',
  observation: 'observation, measurement, experiment, instrument, scientific method, research, science, precision',
  cosmology: 'cosmology, universe, cosmos, big bang, black hole, dark matter, dark energy, relativity, general relativity, spacetime, gravity, galaxy, multiverse, einstein, expansion of the universe',
  physics: 'physics, mechanics, classical mechanics, newton, motion, momentum, force, thermodynamics, entropy, heat, friction, causality, cause and effect, action and reaction',
  quantum: 'quantum, quantum mechanics, quantum physics, quantum computing, superposition, entanglement, particle physics, atom, electron, nuclear physics, uncertainty principle, string theory',
  radio: 'radio, broadcast, antenna, wireless, spectrum, shortwave, electromagnetism, light',
  interference: 'interference, resonance, signal, noise, signal and noise, wave, frequency, oscillation, beat frequency, vibration, signal processing',
  biology: 'biology, cell, microbiology, bacteria, virus, organism, microscope, microbiome, zoology, animal, insect, plankton',
  ocean: 'ocean, sea, marine biology, coral, coral reef, tide, deep sea, coast',
  evolution: 'evolution, natural selection, darwin, fossil, palaeontology, paleontology, adaptation, species, extinction',
  plants: 'plant, botany, nature, garden, gardening, forest, flower, leaf, photosynthesis',
  ecology: 'ecology, ecosystem, biodiversity, conservation, environment, wildlife, sustainability, rewilding, environmentalism',
  genetics: 'genetics, gene, dna, genome, crispr, heredity, biotechnology, gene editing, mutation, inheritance of traits',
  medicine: 'medicine, health, healthcare, public health, disease, pandemic, covid, vaccine, epidemic, doctor, drug, pharmacy, nutrition, diet, ayurveda, longevity',
  chemistry: 'chemistry, chemical, molecule, element, periodic table, reaction, alchemy, cooking, cuisine, recipe, spice, coffee, tea',
  climate: 'climate, climate change, climate crisis, global warming, carbon, emission, net zero, glacier, ice, arctic, sea level, polar ice',
  geology: 'geology, earth, earthquake, rock, mineral, volcano, plate tectonics, soil, deep time, mining, mountain, landscape',
  weather: 'weather, meteorology, monsoon, rain, storm, cyclone, wind, season',
  brain: 'brain, neuroscience, neuron, sleep, intelligence, neurodiversity, adhd, autism',

  /* Number and form */
  geometry: 'geometry, euclid, triangle, circle, trigonometry, angle, shape, proportion, golden ratio, pi, pythagoras',
  design: 'design, graphic design, product design, ux, user experience, interface, typography, style guide, template, layout, architecture, drawing, minimalism',
  topology: 'topology, knot, knot theory, entangled, manifold',
  complexity: 'complexity, complex system, systems thinking, system, emergence, chaos, chaos theory, butterfly effect, nonlinear, turbulence, feedback loop',
  symmetry: 'symmetry, group theory, polyhedron, tessellation, pattern, crystal, crystallography, abstract algebra, linear algebra, matrix, dimension, material science, materials',
  number: 'number, number theory, prime, prime number, arithmetic, counting, calculation, algebra, mathematics, maths, calculus, zero, equation, ramanujan',
  infinity: 'infinity, infinite, limit, set theory, cantor, recursion, fractal, zeno, zenos paradox, hilberts hotel, continuum',
  spiral: 'spiral, fibonacci, fibonacci sequence, golden spiral, growth pattern, sequence, series',
  probability: 'probability, chance, randomness, random, bayes, bayesian, stochastic, monte carlo, expected value, coincidence',
  statistics: 'statistics, average, normal distribution, regression, correlation, causation, sampling, survey, polling, outlier',
  logic: 'logic, paradox, contradiction, proof, godel, incompleteness, fallacy, impossible, self reference, argument, rationality',
  'graph-theory': 'graph theory, network theory, network science, small world, six degrees, connection between ideas',

  /* Thought */
  ethics: 'ethics, ai ethics, bioethics, moral, morality, virtue, justice, fairness, trolley problem, utilitarianism, duty, human rights, rights, equality, equal rights, animal rights',
  'free-will': 'free will, choice, determinism, destiny, fate, agency, paradox of choice, freedom, liberty',
  decisions: 'decision, decision making, dilemma, problem solving, strategy of choice, crossroads, uncertainty in decisions',
  time: 'time, clock, calendar, timekeeping, waiting, patience, deadline, time management, ageing, aging, delayed gratification',
  mortality: 'mortality, death, impermanence, finitude, memento mori, immortality, dying, end of life',
  knowledge: 'knowledge, truth, epistemology, wisdom, enlightenment, curiosity, reason, belief, doubt, scepticism, skepticism, critical thinking, ignorance, scientific revolution, thinking, idea',
  hope: 'hope, optimism, courage, gratitude, joy, happiness, contentment, light in darkness',
  ancients: 'stoicism, stoic, plato, socrates, aristotle, ancient greece, ancient philosophy, greek philosophy, classics, marcus aurelius, seneca, epictetus, philosophy, philosopher',
  perspective: 'perspective, depth, reality, metaphysics, simulation, simulation hypothesis, existence, being, ontology, point of view',
  absurd: 'absurd, absurdism, existentialism, nihilism, meaning of life, meaning, purpose, camus, sartre, nietzsche, sisyphus, kafka',
  consciousness: 'consciousness, awareness, mind body problem, qualia, soul, self awareness, hard problem of consciousness, sentience, mindfulness, meditation, inner life',
  religion: 'religion, god, faith, spirituality, sacred, temple, awe, sublime, buddhism, hinduism, vedanta, upanishad, karma, dharma, mythology, myth, bhagavad gita, islam, christianity, ritual, transcendence, akasha, akashic',
  art: 'art, beauty, aesthetics, painting, artist, creativity, sculpture, creative process, originality, imagination',
  language: 'language, linguistics, translation, semantics, wittgenstein, grammar, alphabet, script, communication, rhetoric, sanskrit, hindi, gujarati',

  /* Mind */
  memory: 'memory, forgetting, remembering, nostalgia, recollection, amnesia',
  identity: 'identity, self, personality, selfhood, authenticity, persona',
  mind: 'psychology, mind, cognition, behaviour, behavior, cognitive science, human behaviour, human behavior, human nature',
  perception: 'perception, vision, seeing, recognition, pattern recognition, attention, sense, focus',
  interpretation: 'interpretation, projection, unconscious, subconscious, freud, jung, dream, personality test, rorschach, symbolism, ambiguity',
  bias: 'bias, cognitive bias, heuristic, illusion, optical illusion, judgement, judgment, confirmation bias, irrationality, behavioural economics, behavioral economics, behavioural finance, behavioral finance, stereotype, prejudice',
  emotion: 'emotion, feeling, anxiety, stress, fear, overthinking, anger, envy, jealousy, burnout, depression, mental health, therapy',
  habit: 'habit, routine, discipline, self improvement, practice, progress, learning curve, goal, motivation, perseverance, growth mindset, mastery, skill, ambition',
  conformity: 'conformity, groupthink, obedience, peer pressure, crowd psychology, herd behaviour, herd behavior, herd mentality, individuality',

  /* People together */
  democracy: 'democracy, election, voting, vote, ballot, parliament, constitution, republic, citizen, citizenship, referendum, politics, political, government, indian politics',
  migration: 'migration, immigrant, immigration, emigration, refugee, diaspora, displacement, exile, nomad, border, brain drain',
  cities: 'city, urban, urbanism, urban planning, urbanisation, urbanization, town, street, neighbourhood, public space, smart city, slum',
  media: 'media, journalism, news, press, misinformation, fake news, propaganda, disinformation, free speech, freedom of speech, censorship, podcast, voice, advertising, marketing, brand, branding, influencer',
  sound: 'sound, acoustics, music, audio, hearing, harmony, song, jazz, raga, melody, orchestra, silence in music',
  public: 'public, crowd, population, demographics, society, sociology, people, protest, public opinion, collective action, social movement, overpopulation, cricket, football, sport, olympics',
  community: 'community, cooperation, solidarity, culture, tradition, craft, weaving, textile, handloom, diversity, commons, festival, fashion, folklore, anthropology',
  education: 'education, school, university, college, teaching, teacher, student, learning, exam, curriculum, reading, literature, book, library, novel, indian education',
  writing: 'writing, essay, letter, poetry, poem, author, storytelling, story, narrative, journal, diary, blog, fiction, editing',
  power: 'power, war, conflict, geopolitics, game theory, chess, rivalry, military, diplomacy, cold war, world war, battle, treaty, weapon, authoritarianism, dictatorship, nationalism, terrorism, game, video game',
  law: 'law, legal, court, contract, crime, policy, regulation, governance, corruption, bureaucracy, punishment, prison, copyright, patent, intellectual property',
  gender: 'gender, feminism, woman, patriarchy, masculinity, gender equality',
  family: 'family, parent, parenting, childhood, generation, ancestry, genealogy, marriage, inheritance, mother, father, grandparent',
  film: 'film, cinema, movie, photography, camera, image, visual culture, television',

  /* One life */
  solitude: 'solitude, loneliness, alone, introversion, quiet, silence, isolation, stillness, slow living',
  loss: 'loss, grief, absence, mourning, farewell, goodbye, letting go, heartbreak, longing',
  change: 'change, transition, transformation, new beginning, beginning, opportunity, possibility, threshold, moving on, reinvention, future',
  'growing-up': 'growing up, growth, personal growth, youth, maturity, coming of age, adolescence, becoming, first steps',
  friendship: 'friendship, friend, love, relationship, connection, empathy, kindness, reconciliation, dialogue, conversation, compassion, partnership, collaboration, negotiation, merger',
  resilience: 'resilience, healing, recovery, failure, mistake, repair, kintsugi, imperfection, vulnerability, trauma, wabi sabi, forgiveness, antifragile',
  guidance: 'guidance, mentor, mentorship, role model, direction, north star, leadership, leader, vision statement, trust in others',
  travel: 'travel, journey, voyage, adventure, sailing, wandering, road trip, pilgrimage',
  home: 'home, belonging, hometown, root, homecoming',
  reflection: 'reflection, personal, life, life lesson, lesson, birthday, year in review, personal essay, self reflection, notes to self',

  /* Building things */
  startup: 'startup, start up, entrepreneurship, entrepreneur, founder, venture capital, small business, side project, bootstrapping, new business, seed funding',
  strategy: 'strategy, business strategy, competition, competitive advantage, monopoly, moat, business model, business, negotiation tactics, incentive',
  operations: 'operations, productivity, efficiency, process, workflow, management, organisation, organization, team, teamwork, company, project management, scale, scaling',

  /* The past */
  empire: 'empire, colonialism, colonisation, colonization, imperialism, british raj, east india company, colony, conquest, maurya empire, mughal empire, roman empire, rome, monarchy, king, dynasty',
  decline: 'decline, ruin, fall of rome, civilisation, civilization, lost city, indus valley, indus valley civilisation, ancient egypt, decay, collapse of civilisations',
  archives: 'archive, record, manuscript, document, historiography, library of alexandria, preservation, historical record, primary source, secret, diary of a nation',
  heritage: 'heritage, artefact, artifact, archaeology, archeology, excavation, museum, pottery, antiquity, ancient history, history, historian, past, medieval, middle ages, renaissance, ancient india, indian history',
  geography: 'geography, map, cartography, navigation, exploration, explorer, discovery, silk road, trade route, globe, continent, country, foreign policy, international relations, partition',
  industry: 'industry, industrial revolution, industrialisation, industrialization, factory, steam engine, coal, steel, pollution, industrial policy',
  revolution: 'revolution, independence, freedom struggle, freedom movement, gandhi, civil rights, french revolution, uprising, resistance, reform',
};

export interface Idea {
  /** The relationship, in a few plain words. */
  phrase: string;
  /** The subject that is drawn. */
  motif: MotifId;
  /** Broad subjects it belongs to, closest first. The first one gives it colours and paper. */
  fields: Subject[];
  /** Meanings that lead here, closest first. */
  from: string[];
  /** Combinations that lead here ahead of any single match. */
  together?: string[][];
  /** Arrangements that say it best, as style/layout, best first. Others that suit the motif stay possible. */
  lean: `${StyleId}/${string}`[];
  /** Colours, when the subject's usual ones are not right. */
  palettes?: PaletteId[];
  /** May stand for the whole subject when an essay has no tags that are understood. */
  general?: true;
  /** Left and right carry meaning, so the picture is never mirrored. */
  fixed?: true;
}

export const IDEAS: Record<string, Idea> = {
  /* ── Economics and finance ── */
  'ledger-to-pixels': {
    phrase: 'paper becomes data', motif: 'bankCoin', fields: ['economics', 'technology'], from: ['banking', 'digital-payments', 'money', 'compounding'], together: [['banking', 'digital-payments']],
    lean: ['archival-collage/seam', 'minimal/coin-shadow', 'geometric/curve'], palettes: ['sage-parchment', 'midnight-forest', 'verdigris'], fixed: true,
  },
  'coin-erosion': {
    phrase: 'the same coin buys less each time', motif: 'coin', fields: ['economics'], from: ['inflation', 'money', 'time'], together: [['money', 'inflation'], ['inflation', 'time']],
    lean: ['engraving/night', 'engraving/falling', 'halftone/resolve', 'minimal/lone'], palettes: ['ochre-charcoal', 'sage-parchment', 'oxblood-vellum'], fixed: true,
  },
  'doubling-stacks': {
    phrase: 'each stack is twice the last', motif: 'coins', fields: ['economics', 'business', 'mathematics'], from: ['compounding', 'money'],
    lean: ['geometric/density', 'engraving/specimen', 'minimal/shadow', 'halftone/overprint'], fixed: true,
  },
  'tipping-market': {
    phrase: 'one side rises because the other sinks', motif: 'scales', fields: ['economics', 'business'], from: ['markets', 'economy'], together: [['markets', 'bias']], general: true,
    lean: ['archival-collage/diagonal', 'engraving/crop', 'geometric/shift', 'halftone/inversion'],
  },
  'temple-coin': {
    phrase: 'an institution small enough to spend', motif: 'bankCoin', fields: ['economics', 'history'], from: ['economy', 'banking', 'money'], general: true,
    lean: ['archival-collage/inset', 'halftone/inversion', 'cartographic/boundary', 'geometric/missing'],
  },
  'falling-dominoes': {
    phrase: 'one fall starts the next', motif: 'dominoes', fields: ['economics', 'science', 'society'], from: ['crisis', 'complexity', 'risk'], together: [['crisis', 'banking'], ['crisis', 'debt']],
    lean: ['geometric/shift', 'minimal/shadow', 'archival-collage/torn', 'engraving/specimen'], fixed: true,
  },
  'house-of-cards': {
    phrase: 'very tall, with nothing inside', motif: 'cards', fields: ['economics', 'psychology'], from: ['bubble', 'crisis', 'risk'], together: [['bubble', 'markets'], ['bubble', 'crisis']],
    lean: ['minimal/shadow', 'archival-collage/inset', 'engraving/specimen', 'cartographic/routes'],
  },
  'stacked-cargo': {
    phrase: 'the whole world in boxes', motif: 'crates', fields: ['economics', 'society', 'business'], from: ['trade', 'geography', 'economy'], general: true,
    lean: ['cartographic/routes', 'engraving/crop', 'halftone/overprint', 'archival-collage/overlay'],
  },
  'struck-harvest': {
    phrase: 'a field that became a coin', motif: 'coin', fields: ['economics', 'society'], from: ['agriculture', 'economy', 'money'],
    lean: ['archival-collage/overlay', 'engraving/specimen', 'cartographic/boundary', 'halftone/inversion'], palettes: ['olive-press', 'sepia-gold', 'midnight-forest', 'solar-plate'],
  },
  'marked-link': {
    phrase: 'every link holds the next', motif: 'chain', fields: ['economics', 'technology'], from: ['debt', 'blockchain'],
    lean: ['archival-collage/diagonal', 'mathematical/resonance', 'engraving/crop', 'minimal/cutout'],
  },
  'crowded-roofs': {
    phrase: 'many roofs, one of them yours', motif: 'houses', fields: ['economics', 'society'], from: ['housing', 'cities', 'home'],
    lean: ['geometric/density', 'engraving/crop', 'archival-collage/overlay', 'halftone/inversion'], palettes: ['brick-and-paper', 'terracotta-dusk', 'verdigris', 'clay-and-sky'],
  },
  'missing-rungs': {
    phrase: 'a way up with steps missing', motif: 'ladder', fields: ['society', 'economics'], from: ['inequality', 'labour', 'education'], together: [['inequality', 'education']],
    lean: ['minimal/shadow', 'archival-collage/torn', 'minimal/lone', 'engraving/section'],
  },
  'marked-bead': {
    phrase: 'a great deal counted one bead at a time', motif: 'abacus', fields: ['mathematics', 'economics', 'business'], from: ['accounting', 'number', 'computing'], general: true,
    lean: ['archival-collage/inset', 'engraving/crop', 'geometric/shift', 'minimal/shadow'],
  },
  'thrown-dice': {
    phrase: 'known sides, unknown result', motif: 'dice', fields: ['mathematics', 'economics', 'philosophy'], from: ['probability', 'risk', 'statistics'], together: [['risk', 'markets'], ['risk', 'compounding']], general: true,
    lean: ['minimal/shadow', 'geometric/density', 'halftone/inversion', 'mathematical/divergence'],
  },

  /* ── Technology ── */
  'noise-to-form': {
    phrase: 'scattered dots become a form', motif: 'eye', fields: ['technology', 'psychology'], from: ['ai', 'perception'], together: [['ai', 'perception']],
    lean: ['halftone/eye', 'geometric/missing', 'mathematical/interference', 'geometric/density'], palettes: ['cobalt-proof', 'graphite-lime', 'cyanotype'],
  },
  'learning-web': {
    phrase: 'one point joins two halves', motif: 'network', fields: ['technology', 'society', 'mathematics'], from: ['internet', 'graph-theory', 'ai'], general: true,
    lean: ['engraving/specimen', 'minimal/cutout', 'mathematical/orbits', 'archival-collage/overlay'],
  },
  'turning-wheels': {
    phrase: 'turn one wheel and the last one moves', motif: 'gears', fields: ['technology', 'business', 'science'], from: ['automation', 'engineering', 'operations'], general: true,
    lean: ['archival-collage/overlay', 'engraving/section', 'minimal/cutout', 'halftone/overprint'],
  },
  'punched-cards': {
    phrase: 'holes in paper that say something', motif: 'punchcard', fields: ['technology'], from: ['software', 'computing', 'data'], general: true,
    lean: ['archival-collage/overlay', 'geometric/shift', 'engraving/crop', 'halftone/overprint'],
  },
  'spreading-traces': {
    phrase: 'a very small place with many roads out', motif: 'chip', fields: ['technology', 'economics'], from: ['chips', 'electronics', 'computing'], general: true,
    lean: ['geometric/shift', 'minimal/eclipse', 'engraving/crop', 'archival-collage/inset'],
  },
  'glass-valve': {
    phrase: 'a whole signal held in glass', motif: 'valve', fields: ['technology', 'science'], from: ['electronics', 'radio', 'energy'],
    lean: ['engraving/crop', 'halftone/inversion', 'archival-collage/overlay', 'engraving/section'],
  },
  'digital-key': {
    phrase: 'an old lock with a new key', motif: 'key', fields: ['technology', 'society'], from: ['security', 'privacy'],
    lean: ['archival-collage/inset', 'minimal/lone', 'cartographic/terrain', 'geometric/missing'],
  },
  'watching-eye': {
    phrase: 'what looks back', motif: 'eye', fields: ['technology', 'society', 'psychology'], from: ['surveillance', 'film', 'privacy', 'perception'], together: [['ai', 'surveillance'], ['privacy', 'surveillance']],
    lean: ['geometric/density', 'halftone/inversion', 'mathematical/interference', 'archival-collage/torn'],
  },

  /* ── Science ── */
  'wave-drift': {
    phrase: 'two signals drift in and out of step', motif: 'valve', fields: ['science', 'technology'], from: ['interference', 'radio', 'electronics'], together: [['radio', 'interference']],
    lean: ['mathematical/chart', 'engraving/crop', 'halftone/overprint', 'archival-collage/inset'], palettes: ['mustard-cyan', 'verdigris', 'cyanotype'],
  },
  'celestial-dial': {
    phrase: 'a whole instrument for one star', motif: 'armillary', fields: ['science', 'history'], from: ['astronomy', 'observation', 'time'], together: [['astronomy', 'observation'], ['astronomy', 'time']],
    lean: ['engraving/cropped', 'archival-collage/torn', 'mathematical/orbits', 'minimal/eclipse'], palettes: ['night-atlas', 'mustard-cyan', 'cyanotype'],
  },
  'nested-spheres': {
    phrase: 'rings within rings, and us in the middle', motif: 'armillary', fields: ['science', 'philosophy'], from: ['cosmology', 'observation', 'astronomy'], general: true,
    lean: ['mathematical/orbits', 'engraving/crop', 'archival-collage/torn', 'halftone/inversion'], palettes: ['night-atlas', 'mustard-cyan', 'plum-plate', 'cyanotype'],
  },
  'passing-impulse': {
    phrase: 'a push that arrives at the far end', motif: 'cradle', fields: ['science'], from: ['physics', 'energy'], general: true,
    lean: ['engraving/specimen', 'geometric/shift', 'minimal/shadow', 'archival-collage/diagonal'],
  },
  'point-and-rings': {
    phrase: 'everywhere on the ring until it is looked at', motif: 'orbit', fields: ['science', 'philosophy'], from: ['quantum', 'energy'], together: [['quantum', 'computing']],
    lean: ['halftone/resolve', 'engraving/crop', 'mathematical/divergence', 'minimal/eclipse'],
  },
  'small-architecture': {
    phrase: 'a building too small to see', motif: 'radiolarian', fields: ['science'], from: ['biology', 'ocean'], general: true,
    lean: ['engraving/crop', 'halftone/inversion', 'mathematical/interference', 'archival-collage/inset'],
  },
  'slow-spiral': {
    phrase: 'the same step, a little larger each time', motif: 'shell', fields: ['science', 'mathematics'], from: ['evolution', 'spiral', 'ocean'],
    lean: ['engraving/section', 'mathematical/interference', 'archival-collage/torn', 'cartographic/terrain'],
  },
  'unfolding-fern': {
    phrase: 'one leaf made of the same leaf', motif: 'fern', fields: ['science', 'personal'], from: ['plants', 'ecology', 'infinity'], general: true,
    lean: ['archival-collage/overlay', 'minimal/cutout', 'engraving/specimen', 'halftone/overprint'], palettes: ['olive-press', 'midnight-forest', 'verdigris', 'sea-glass'],
  },
  'twin-strand': {
    phrase: 'two strands that spell each other', motif: 'helix', fields: ['science'], from: ['genetics', 'biology'],
    lean: ['archival-collage/diagonal', 'engraving/section', 'halftone/resolve', 'mathematical/divergence'],
  },
  'ground-remedy': {
    phrase: 'ground, mixed and changed', motif: 'mortar', fields: ['science', 'society'], from: ['medicine', 'chemistry'],
    lean: ['archival-collage/overlay', 'engraving/specimen', 'minimal/cutout', 'halftone/inversion'],
  },
  'hidden-mass': {
    phrase: 'most of it is below the line', motif: 'iceberg', fields: ['science', 'psychology', 'society'], from: ['climate', 'interpretation', 'ocean'], together: [['climate', 'economy'], ['climate', 'democracy']],
    lean: ['halftone/overprint', 'mathematical/resonance', 'archival-collage/torn', 'cartographic/terrain'], palettes: ['cyanotype', 'sea-glass', 'cobalt-proof', 'clay-and-sky'],
  },
  'layers-of-time': {
    phrase: 'every age pressed into a line', motif: 'strata', fields: ['science', 'history'], from: ['geology', 'evolution', 'heritage'], together: [['geology', 'time']],
    lean: ['geometric/shift', 'cartographic/terrain', 'archival-collage/torn', 'engraving/section'], palettes: ['terracotta-dusk', 'sepia-gold', 'verdigris', 'mustard-cyan'],
  },
  'nearest-moon': {
    phrase: 'close enough to visit, far enough to miss', motif: 'moon', fields: ['personal', 'science'], from: ['space', 'reflection', 'solitude'], general: true,
    lean: ['engraving/crop', 'mathematical/orbits', 'halftone/inversion', 'archival-collage/torn'], palettes: ['night-atlas', 'plum-plate', 'cyanotype', 'faded-rose'],
  },

  /* ── Mathematics ── */
  'drawn-arc': {
    phrase: 'one fixed point and one that travels', motif: 'compass', fields: ['mathematics', 'science'], from: ['geometry', 'design', 'engineering'], general: true,
    lean: ['engraving/specimen', 'archival-collage/torn', 'minimal/shadow', 'mathematical/orbits'],
  },
  'hollow-solid': {
    phrase: 'the same from every side', motif: 'polyhedron', fields: ['mathematics', 'science'], from: ['symmetry', 'geometry', 'chemistry'], general: true,
    lean: ['mathematical/interference', 'geometric/shift', 'archival-collage/overlay', 'engraving/section'],
  },
  'endless-knot': {
    phrase: 'one line that never meets its end', motif: 'knot', fields: ['mathematics', 'psychology', 'philosophy'], from: ['topology', 'complexity', 'emotion'], general: true,
    lean: ['mathematical/resonance', 'archival-collage/diagonal', 'minimal/cutout', 'engraving/crop'],
  },
  'impossible-object': {
    phrase: 'every corner is right and the whole is wrong', motif: 'tribar', fields: ['philosophy', 'mathematics'], from: ['logic', 'absurd', 'bias'], general: true,
    lean: ['geometric/missing', 'minimal/eclipse', 'mathematical/interference', 'engraving/specimen'],
  },
  'receding-arches': {
    phrase: 'one more arch behind the last', motif: 'arcade', fields: ['philosophy', 'mathematics'], from: ['infinity', 'perspective'], general: true,
    lean: ['minimal/shadow', 'archival-collage/inset', 'halftone/inversion', 'engraving/crop'],
  },

  /* ── Philosophy ── */
  'tilting-scales': {
    phrase: 'two things that cannot both win', motif: 'scales', fields: ['philosophy', 'society'], from: ['ethics', 'gender', 'law', 'decisions'], together: [['ethics', 'ai'], ['ethics', 'law']],
    lean: ['minimal/eclipse', 'engraving/section', 'archival-collage/overlay', 'halftone/resolve'],
  },
  'one-way-in': {
    phrase: 'many turnings, one centre', motif: 'labyrinth', fields: ['philosophy', 'technology', 'business'], from: ['free-will', 'decisions', 'algorithm', 'absurd'], general: true,
    lean: ['minimal/cutout', 'mathematical/interference', 'cartographic/boundary', 'engraving/crop'],
  },
  'running-sand': {
    phrase: 'what is left, falling', motif: 'hourglass', fields: ['philosophy', 'personal', 'science'], from: ['time', 'mortality'], together: [['time', 'mortality']],
    lean: ['archival-collage/diagonal', 'halftone/resolve', 'minimal/shadow', 'engraving/section'],
  },
  'one-flame': {
    phrase: 'one light in a large dark room', motif: 'candle', fields: ['philosophy', 'personal'], from: ['knowledge', 'hope', 'mortality'], general: true,
    lean: ['minimal/eclipse', 'halftone/inversion', 'archival-collage/inset', 'engraving/crop'],
  },
  'standing-columns': {
    phrase: 'old and still holding something up', motif: 'columns', fields: ['philosophy', 'history', 'society'], from: ['ancients', 'democracy', 'heritage'], together: [['ancients', 'ethics']], general: true,
    lean: ['archival-collage/torn', 'geometric/shift', 'cartographic/terrain', 'engraving/section'],
  },
  'open-dome': {
    phrase: 'a roof with a hole for the sky', motif: 'dome', fields: ['philosophy', 'history'], from: ['religion', 'perspective'],
    lean: ['engraving/crop', 'halftone/inversion', 'mathematical/divergence', 'archival-collage/overlay'],
  },
  'eclipsed-mind': {
    phrase: 'a mind that cannot see all of itself', motif: 'head', fields: ['philosophy', 'psychology', 'science'], from: ['consciousness', 'brain', 'mind'], together: [['consciousness', 'ai'], ['brain', 'consciousness']],
    lean: ['minimal/eclipse', 'mathematical/interference', 'halftone/resolve', 'mathematical/divergence'],
  },

  /* ── Psychology ── */
  'offset-profiles': {
    phrase: 'a second impression keeps what the first lost', motif: 'head', fields: ['psychology', 'personal'], from: ['memory', 'identity', 'mind'], together: [['memory', 'identity']],
    lean: ['minimal/pair', 'geometric/shift', 'archival-collage/torn', 'halftone/overprint'], palettes: ['faded-rose', 'plum-plate', 'terracotta-dusk'],
  },
  'mirrored-blot': {
    phrase: 'what you see says who is looking', motif: 'inkblot', fields: ['psychology'], from: ['interpretation', 'mind'], general: true,
    lean: ['cartographic/terrain', 'halftone/overprint', 'archival-collage/diagonal', 'geometric/density'],
  },
  'two-readings': {
    phrase: 'one outline, two things', motif: 'vase', fields: ['psychology', 'philosophy', 'society'], from: ['bias', 'art', 'perception'], together: [['bias', 'decisions']], general: true,
    lean: ['halftone/resolve', 'mathematical/resonance', 'geometric/missing', 'minimal/cutout'],
  },
  'turning-stairs': {
    phrase: 'round again, one floor higher', motif: 'stairs', fields: ['personal', 'psychology', 'business'], from: ['habit', 'growing-up', 'labour'],
    lean: ['archival-collage/overlay', 'engraving/section', 'minimal/shadow', 'halftone/inversion'],
  },
  'mended-bowl': {
    phrase: 'stronger along the cracks', motif: 'bowl', fields: ['personal', 'psychology', 'history'], from: ['resilience', 'emotion', 'art'], general: true,
    lean: ['minimal/shadow', 'archival-collage/overlay', 'cartographic/boundary', 'engraving/crop'],
  },

  /* ── One life ── */
  'empty-chair': {
    phrase: 'the shape of someone not there', motif: 'chair', fields: ['personal', 'psychology'], from: ['loss', 'solitude'],
    lean: ['minimal/shadow', 'minimal/cutout', 'engraving/specimen', 'halftone/inversion'],
  },
  'paper-boat': {
    phrase: 'a small thing on a wide water', motif: 'boat', fields: ['personal', 'philosophy'], from: ['travel', 'solitude', 'reflection'], general: true,
    lean: ['mathematical/divergence', 'cartographic/routes', 'minimal/shadow', 'halftone/resolve'],
  },
  'door-ajar': {
    phrase: 'light from the next room', motif: 'door', fields: ['personal', 'business'], from: ['change', 'home', 'free-will'], general: true,
    lean: ['minimal/eclipse', 'halftone/inversion', 'archival-collage/inset', 'engraving/crop'],
  },
  'stone-bridge': {
    phrase: 'two sides held together by one stone', motif: 'bridge', fields: ['society', 'personal', 'business'], from: ['friendship', 'infrastructure', 'community'], general: true,
    lean: ['archival-collage/diagonal', 'mathematical/resonance', 'engraving/specimen', 'geometric/shift'],
  },
  'fixed-light': {
    phrase: 'it stays so that others can move', motif: 'lighthouse', fields: ['personal', 'business', 'science'], from: ['guidance', 'weather', 'hope'],
    lean: ['minimal/eclipse', 'engraving/crop', 'cartographic/boundary', 'halftone/inversion'],
  },

  /* ── Society ── */
  'flock-crossing': {
    phrase: 'a flock crosses a line it cannot see', motif: 'birds', fields: ['society', 'history', 'science'], from: ['migration', 'ecology', 'free-will'], together: [['migration', 'democracy'], ['migration', 'geography']],
    lean: ['cartographic/routes', 'minimal/eclipse', 'engraving/crop', 'halftone/overprint'],
  },
  'one-in-a-crowd': {
    phrase: 'everyone alike, and one who is not', motif: 'crowd', fields: ['society', 'psychology'], from: ['public', 'conformity', 'statistics'], general: true,
    lean: ['engraving/crop', 'geometric/density', 'halftone/inversion', 'archival-collage/inset'],
  },
  'cast-ballot': {
    phrase: 'a folded paper that weighs as much as any other', motif: 'ballot', fields: ['society'], from: ['democracy', 'revolution', 'law'], together: [['democracy', 'media']],
    lean: ['minimal/lone', 'archival-collage/overlay', 'halftone/overprint', 'geometric/density'],
  },
  'city-plan': {
    phrase: 'streets drawn by whoever walked them', motif: 'town', fields: ['society', 'history'], from: ['cities', 'infrastructure'], general: true,
    lean: ['geometric/shift', 'archival-collage/torn', 'engraving/specimen', 'cartographic/routes'],
  },
  'public-voice': {
    phrase: 'one voice made large', motif: 'horn', fields: ['society', 'business'], from: ['media', 'sound', 'language'], together: [['media', 'democracy'], ['media', 'power']],
    lean: ['halftone/overprint', 'mathematical/divergence', 'archival-collage/overlay', 'minimal/eclipse'],
  },
  'woven-thread': {
    phrase: 'many threads, one cloth', motif: 'weave', fields: ['society', 'history'], from: ['community', 'heritage', 'design'], general: true,
    lean: ['archival-collage/diagonal', 'engraving/section', 'geometric/density', 'halftone/resolve'],
  },
  'turning-page': {
    phrase: 'a page on its way to being read', motif: 'book', fields: ['society', 'personal', 'philosophy'], from: ['education', 'writing', 'knowledge'],
    lean: ['archival-collage/inset', 'halftone/resolve', 'minimal/cutout', 'engraving/crop'],
  },
  'drawn-line': {
    phrase: 'a thought on its way to being a line', motif: 'quill', fields: ['personal', 'society', 'history'], from: ['writing', 'language', 'art'],
    lean: ['archival-collage/torn', 'minimal/shadow', 'engraving/specimen', 'halftone/inversion'],
  },
  'known-world': {
    phrase: 'one place marked on all the others', motif: 'globe', fields: ['history', 'society', 'economics'], from: ['geography', 'trade', 'power'], together: [['geography', 'power'], ['trade', 'power']], general: true,
    lean: ['cartographic/routes', 'archival-collage/torn', 'mathematical/orbits', 'geometric/density'],
  },

  /* ── Business ── */
  'fallen-king': {
    phrase: 'one move ends it', motif: 'endgame', fields: ['business', 'society', 'history'], from: ['strategy', 'power'], together: [['strategy', 'markets']], general: true,
    lean: ['archival-collage/inset', 'minimal/shadow', 'engraving/crop', 'geometric/missing'],
  },
  'first-roots': {
    phrase: 'more below the ground than above', motif: 'sprout', fields: ['business', 'personal'], from: ['startup', 'growing-up', 'plants'], general: true,
    lean: ['engraving/section', 'archival-collage/overlay', 'minimal/cutout', 'halftone/inversion'],
  },
  'branching-tree': {
    phrase: 'one trunk, many ends', motif: 'tree', fields: ['society', 'personal', 'science'], from: ['family', 'ecology', 'decisions'],
    lean: ['minimal/eclipse', 'engraving/specimen', 'archival-collage/diagonal', 'minimal/cutout'],
  },
  'smoke-and-steel': {
    phrase: 'a whole century under one roof', motif: 'factory', fields: ['history', 'economics', 'technology'], from: ['industry', 'labour', 'automation'], together: [['automation', 'labour'], ['ai', 'labour']],
    lean: ['halftone/overprint', 'archival-collage/overlay', 'geometric/density', 'engraving/specimen'],
  },

  /* ── History ── */
  'last-columns': {
    phrase: 'what outlasts the people it was for', motif: 'ruin', fields: ['history', 'philosophy'], from: ['empire', 'decline', 'ancients'], general: true,
    lean: ['cartographic/terrain', 'archival-collage/diagonal', 'engraving/crop', 'halftone/resolve'],
  },
  'wax-seal': {
    phrase: 'a promise pressed into wax', motif: 'seal', fields: ['history', 'society', 'business'], from: ['archives', 'law', 'empire'], general: true,
    lean: ['archival-collage/inset', 'engraving/crop', 'halftone/inversion', 'cartographic/boundary'],
  },
  'missing-shard': {
    phrase: 'known by the piece that is gone', motif: 'amphora', fields: ['history', 'society'], from: ['heritage', 'decline', 'art'], general: true,
    lean: ['archival-collage/torn', 'geometric/missing', 'cartographic/terrain', 'minimal/cutout'],
  },
  'marching-feet': {
    phrase: 'many small steps in one direction', motif: 'crowd', fields: ['history', 'society'], from: ['revolution', 'public'],
    lean: ['halftone/overprint', 'archival-collage/torn', 'engraving/crop', 'geometric/shift'],
  },

  /* ── When nothing else is known ── */
  'open-orbit': {
    phrase: 'a small star, and something passing it', motif: 'orbit', fields: ['science'], from: [],
    lean: ['engraving/crop', 'mathematical/divergence', 'halftone/resolve', 'minimal/eclipse'], palettes: ['night-atlas', 'sepia-gold', 'lavender-stone', 'clay-and-sky'],
  },
};

/** The composition used when nothing at all can be read from an essay. */
export const NEUTRAL = 'open-orbit';
