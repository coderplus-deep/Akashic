/**
 * A small note on the reader's device that says "someone is signed in here",
 * so the header can show the profile menu at once. It lets every page, essays
 * included, load without contacting Firebase. It grants nothing: access is
 * always decided by Firebase Authentication and the Firestore rules.
 */
import { writeSaved } from './saved.ts';

const KEY = 'akashic:reader';

export interface ReaderNote { name: string; verified: boolean }

export function readNote(): ReaderNote | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return v && typeof v.name === 'string' ? { name: v.name, verified: v.verified === true } : null;
  } catch { return null; }
}

export function writeNote(note: ReaderNote | null) {
  try {
    if (note) localStorage.setItem(KEY, JSON.stringify(note)); else localStorage.removeItem(KEY);
  } catch { /* storage blocked: the header simply keeps showing Log in */ }
  if (!note) writeSaved([]); // the next reader on this device starts fresh
  window.__applyReader?.();
  document.dispatchEvent(new Event('akashic:reader'));
}

/** Accepts only paths on this site, so a crafted link cannot send a reader elsewhere. */
export function safeNext(value: string | null): string | null {
  if (!value || !value.startsWith('/')) return null;
  try {
    const url = new URL(value, location.origin);
    if (url.origin !== location.origin) return null;
    // "/.//elsewhere.com" is tidied to "//elsewhere.com", which a browser reads as another site.
    if (url.pathname.startsWith('//')) return null;
    if (/^\/(sign-in|register|reset-password|account|auth)(\/|$)/.test(url.pathname)) return null;
    return url.pathname + url.search + url.hash;
  } catch { return null; }
}
