/** Guidance only: Firebase enforces the real rule, eight characters or more. */
export const STRENGTH = ['8 characters or more', 'Too short', 'Fair', 'Good', 'Strong'] as const;

/** Length counts most, then variety. Runs like "aaaa" or "1234", and the reader's own details, count for little. */
export function strength(password: string, own: string[] = []): 0 | 1 | 2 | 3 | 4 {
  if (!password) return 0;
  if (password.length < 8) return 1;
  let rest = password.toLowerCase();
  const known = own.flatMap((v) => v.toLowerCase().split(/[\s@.]+/)).filter((v) => v.length > 2);
  for (const word of [...known, 'password', 'qwerty', 'akashic', 'letmein', 'welcome']) rest = rest.replaceAll(word, '*');
  const useful = [...rest].filter((c, i, all) => {
    const step = i ? c.charCodeAt(0) - all[i - 1].charCodeAt(0) : 9;
    return Math.abs(step) > 1;
  }).length;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^\da-zA-Z]/].filter((kind) => kind.test(password)).length;
  if (useful >= 14 || (useful >= 11 && kinds > 2)) return 4;
  if (useful >= 11 || (useful >= 7 && kinds > 2)) return 3;
  return 2;
}
