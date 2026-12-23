/** Plain-language messages for the errors a reader can meet. */
export const errorCode = (e: unknown): string =>
  typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';

const OFFLINE = 'We could not reach your account. Check your connection and try again. Every essay stays open to read without an account.';

// The same words for a wrong password and an unknown email, so nobody can test who has an account.
const MISMATCH = 'That email and password do not match. If you joined with Google, use Continue with Google instead.';

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': MISMATCH,
  'auth/wrong-password': MISMATCH,
  'auth/user-not-found': MISMATCH,
  'auth/email-already-in-use': 'This email already has an account. Log in instead, using Google if that is how you joined, or reset your password.',
  'auth/invalid-email': 'That does not look like an email address.',
  'auth/weak-password': 'Please choose a longer password.',
  'auth/password-does-not-meet-requirements': 'That password does not meet the requirements. Try a longer one.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/quota-exceeded': 'We have reached today’s limit for this. Please try again tomorrow.',
  'auth/user-disabled': 'This account has been disabled. Write to us if you think that is a mistake.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.',
  'auth/network-request-failed': OFFLINE,
  'auth/timeout': OFFLINE,
  'auth/internal-error': OFFLINE, // what Firebase reports when Google's own script is blocked or unreachable
  'auth/user-mismatch': 'That is a different Google account. Choose the one you use for Akashic.',
  'auth/expired-action-code': 'This link has expired. Please ask for a new one.',
  'auth/invalid-action-code': 'This link has already been used or is no longer valid. Please ask for a new one.',
  'auth/unauthorized-domain': 'Google login is not set up for this web address yet. You can use your email and password.',
  'auth/operation-not-allowed': 'This way of logging in is not switched on yet.',
  'unavailable': OFFLINE,
  'unknown': OFFLINE, // Firestore's word for a request that never arrived
  'permission-denied': 'Saving is not available right now. Please try again later.',
};

// App Check turned the request away, or never got an answer from reCAPTCHA.
const GUARD = 'The check that keeps bots out did not go through. If you use an ad or script blocker, pause it for this page, reload and try again.';

/** Null means the reader chose to stop, so there is nothing to say. */
export function messageFor(e: unknown, passwordOnly = false): string | null {
  const code = errorCode(e);
  if (passwordOnly && ['auth/invalid-credential', 'auth/wrong-password'].includes(code)) return 'That password is not right.';
  if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'].includes(code)) return null;
  if (code.startsWith('appCheck/') || code.startsWith('auth/firebase-app-check')) return GUARD;
  if (e instanceof TypeError) return OFFLINE; // a script or request that never arrived
  return MESSAGES[code] ?? `Something went wrong. Please try again.${code ? ` (${code})` : ''}`;
}
