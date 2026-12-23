/**
 * Which essays this reader has saved, remembered on their device so that essay
 * pages can show "Saved" without contacting Firebase. The real list lives in
 * Firestore. This copy is refreshed at log in and on the account page, and
 * cleared at log out.
 */
const KEY = 'akashic:saved';
const ASKED = 'akashic:save-next';
const HOUR = 3_600_000;

export function readSaved(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((id) => typeof id === 'string') : [];
  } catch { return []; }
}

export function writeSaved(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(KEY, JSON.stringify(ids)); else localStorage.removeItem(KEY);
  } catch { /* storage blocked: buttons show Save until pressed */ }
  document.dispatchEvent(new Event('akashic:saved'));
}

/** Pressed Save before logging in? Keep the wish for an hour, in this tab only. */
export function askToSave(id: string | null) {
  try {
    if (id) sessionStorage.setItem(ASKED, JSON.stringify({ id, at: Date.now() })); else sessionStorage.removeItem(ASKED);
  } catch { /* they can press Save again */ }
}
export function askedToSave(): string | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(ASKED) ?? 'null');
    return v && typeof v.id === 'string' && Date.now() - v.at < HOUR ? v.id : null;
  } catch { return null; }
}
