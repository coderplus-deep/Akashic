export const SITE = {
  title: 'Akashic',
  tagline: 'An archive of endless curiosity.',
  description:
    'Akashic is an independent publication by Deep Patwa on science, mathematics, technology, finance, economics, philosophy and society.',
  author: 'Deep Patwa',
  locale: 'en',
  // Fill these in when the accounts exist. Empty values are hidden in the footer.
  social: {
    github: 'https://github.com/coderplus-deep',
    x: '',
    linkedin: 'https://www.linkedin.com/in/deep-patwa-941230332/',
    email: 'deeppersonal1234@gmail.com',
  },
} as const;

export const FIELDS = {
  science: { label: 'Science', glyph: '☉' },
  mathematics: { label: 'Mathematics', glyph: '∑' },
  technology: { label: 'Technology', glyph: '⌁' },
  finance: { label: 'Finance', glyph: '%' },
  economics: { label: 'Economics', glyph: '⇄' },
  philosophy: { label: 'Philosophy', glyph: '∴' },
  society: { label: 'Society', glyph: '⁂' },
} as const;

export type FieldKey = keyof typeof FIELDS;
export const FIELD_KEYS = Object.keys(FIELDS) as [FieldKey, ...FieldKey[]];

export const NAV = [
  { href: '/essays', label: 'Essays' },
  { href: '/archive', label: 'Archive' },
  { href: '/about', label: 'About' },
] as const;
