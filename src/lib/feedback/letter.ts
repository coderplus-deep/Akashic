/** What a reader can send from /feedback, and how it becomes an email. No browser code, so it can be tested. */
export const TOPICS = ['An essay', 'The website', 'An idea for an essay', 'Something else'] as const;
export const LONGEST = 5000;

export interface Letter { topic: string; message: string; name: string; email: string }
export type Problems = Partial<Record<'message' | 'name' | 'email', string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function problemsIn(letter: Letter): Problems {
  const found: Problems = {};
  if (!letter.message.trim()) found.message = 'Write your feedback first.';
  if (!letter.name.trim()) found.name = 'Enter your name.';
  const email = letter.email.trim();
  if (email && !EMAIL.test(email)) found.email = 'That does not look like an email address. Correct it, or leave it empty.';
  return found;
}

/**
 * The fields Web3Forms receives. It sets `email` as the reply address, and every other field is
 * printed in the email, so an address that was left empty is left out.
 */
export function toSubmission(letter: Letter, accessKey: string): Record<string, string> {
  const email = letter.email.trim();
  return {
    access_key: accessKey,
    subject: `Akashic feedback: ${letter.topic}`,
    topic: letter.topic,
    message: letter.message.trim(),
    name: letter.name.trim(),
    ...(email && { email }),
  };
}
