import { CONCEPTS } from './domains.ts';

/** Reading words. Whole tokens only, so "AI" is never found inside "chair" and C++ stays C++. */

/** Lower case, plain letters, single spaces. Keeps + and # where they belong to a word, as in C++ and C#. */
export function normalise(text: string): string {
  return text
    .normalize('NFKD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFKC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[’'`](s\b)?/g, '')
    .replace(/(^|[^\p{L}\p{N}+#])[+#]+/gu, '$1 ')
    .replace(/[^\p{L}\p{N}\p{M}+#]+/gu, ' ')
    .trim().replace(/\s+/g, ' ');
}

const IRREGULAR: Record<string, string> = { people: 'person', children: 'child', men: 'man', women: 'woman', mice: 'mouse', lives: 'life', wolves: 'wolf', data: 'data', series: 'series', species: 'species' };
/** Folds plurals together. Applied to both sides of every comparison, so it only has to be consistent. */
export function stem(word: string): string {
  if (Object.hasOwn(IRREGULAR, word)) return IRREGULAR[word]!;
  if (word.length < 4 || /(ss|us|is)$/.test(word)) return word;
  if (/ies$/.test(word) && word.length > 4) return word.slice(0, -3) + 'y';
  if (/(ch|sh|x|z|ss)es$/.test(word)) return word.slice(0, -2);
  return word.replace(/s$/, '');
}
const words = (text: string) => { const t = normalise(text); return t ? t.split(' ').map(stem) : []; };

interface Phrase { words: string[]; concept: string }
let phrases: Phrase[] | undefined;
/** Every known phrase, longest first, so "machine learning" is read before "machine". */
function dictionary(): Phrase[] {
  phrases ??= Object.entries(CONCEPTS)
    .flatMap(([concept, list]) => list.split(',').map((phrase) => ({ words: words(phrase), concept })))
    .filter((p) => p.words.length)
    .sort((a, b) => b.words.length - a.words.length || (a.words.join(' ') < b.words.join(' ') ? -1 : 1));
  return phrases;
}

/** The meanings found in a piece of text. Each word is used once, by the longest phrase that claims it. */
export function meanings(text: string): string[] {
  const left: (string | null)[] = words(text), found = new Set<string>();
  for (const p of dictionary()) {
    for (let i = 0; i + p.words.length <= left.length; i++) {
      if (p.words.every((w, k) => left[i + k] === w)) { found.add(p.concept); left.fill(null, i, i + p.words.length); }
    }
  }
  return [...found].sort();
}

/** Tags as a clean, sorted set. Accepts a list or one string with commas, semicolons or line breaks. */
export function cleanTags(tags: readonly unknown[] | string | undefined): string[] {
  const list = typeof tags === 'string' ? tags.split(/[,;\n]/) : (tags ?? []).map(String);
  return [...new Set(list.map(normalise).filter(Boolean))].sort();
}
