/**
 * Everything that talks to Firebase. Loaded only by the account pages, and
 * elsewhere at the moment a reader signs out or presses Save. Never import it statically from
 * a reading page.
 */
import { initializeApp } from 'firebase/app';
import { ReCaptchaEnterpriseProvider, getToken, initializeAppCheck, type AppCheck } from 'firebase/app-check';
import {
  EmailAuthProvider, GoogleAuthProvider, applyActionCode, browserLocalPersistence, browserPopupRedirectResolver, checkActionCode,
  confirmPasswordReset, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, indexedDBLocalPersistence,
  initializeAuth, linkWithCredential, onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup, reload,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut as fbSignOut,
  updateProfile, verifyPasswordResetCode, type AuthCredential, type User,
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, orderBy, query, serverTimestamp, setDoc, updateDoc,
  writeBatch,
} from 'firebase/firestore/lite';
import { firebaseConfig, recaptchaKey, useEmulators } from './config';
import { errorCode } from './errors';
import { readNote, writeNote } from './reader';
import { askToSave, askedToSave, readSaved, writeSaved } from './saved';

export type { User };

const app = initializeApp(firebaseConfig);

/**
 * The bot check. reCAPTCHA scores the visit out of sight, App Check turns a
 * passing score into a short-lived token, and Firebase itself refuses requests
 * that come without one once enforcement is on. A script that skips this page
 * therefore gets nowhere. Started on the account pages, and when a logged-in
 * reader presses Save. Never by reading, and never at log out.
 */
let appCheck: AppCheck | undefined;
async function passBotCheck() {
  if (!recaptchaKey || useEmulators) return;
  // `npm run dev` prints a debug token to allow in the Firebase Console, because localhost cannot pass reCAPTCHA.
  if (import.meta.env.DEV) window.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  appCheck ??= initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(recaptchaKey), isTokenAutoRefreshEnabled: true });
  await getToken(appCheck);
}
if (/^\/(sign-in|register|reset-password|account|auth)(\/|$)/.test(location.pathname)) {
  // Ask at once. If the first token were fetched after a press, Google's window would open too late and be blocked.
  passBotCheck().catch(() => { /* asked again when a form is sent */ });
}

export const auth = initializeAuth(app, {
  // Persistent sessions: the reader stays signed in until they sign out.
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  // On pages with a Google button, let Firebase prepare Google's window early.
  // Safari and phones block it if it opens too long after the press.
  popupRedirectResolver: /^\/(sign-in|register|account)(\/|$)/.test(location.pathname) ? browserPopupRedirectResolver : undefined,
});
const db = getFirestore(app);
if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
auth.useDeviceLanguage();

const google = () => {
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  return p;
};

export const NAME_MAX = 80;
export const cleanName = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
const nameOf = (u: User) => cleanName(u.displayName) || 'Reader';

/** False once this reader has logged out, even while an answer meant for them is still on its way. */
const stillHere = (uid: string) => auth.currentUser?.uid === uid;

function noteFor(u: User | null) {
  if (u && !stillHere(u.uid)) return;
  writeNote(u ? { name: nameOf(u), verified: u.emailVerified } : null);
}

/** The signed-in reader, or null, once Firebase has restored the session. */
export async function currentUser(): Promise<User | null> {
  await auth.authStateReady();
  noteFor(auth.currentUser);
  return auth.currentUser;
}

/** Runs when the reader signs in or out, in this tab or another. */
export const onReader = (fn: (u: User | null) => void) => onAuthStateChanged(auth, fn);

// ── Profile ──────────────────────────────────────────────────────────────

const profileRef = (uid: string) => doc(db, 'users', uid);

/**
 * Creates the private Firestore profile the first time a reader arrives with a
 * confirmed email. Never blocks signing in: if Firestore cannot be reached, the
 * next visit to the account page tries again.
 */
async function ensureProfile(user: User) {
  if (!user.emailVerified) return;
  try {
    // The rules read "confirmed" from the ID token, which can predate the click in the email.
    const token = await user.getIdTokenResult();
    if (token.claims.email_verified !== true) await user.getIdToken(true);
    if ((await getDoc(profileRef(user.uid))).exists()) return;
    await setDoc(profileRef(user.uid), { displayName: nameOf(user), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  } catch (e) {
    console.warn('Akashic: the profile could not be saved yet.', errorCode(e));
  }
}

async function welcome(user: User) {
  noteFor(user);
  await ensureProfile(user);
  await catchUp(user);
  return user;
}

export async function rename(name: string) {
  const user = auth.currentUser!;
  const displayName = cleanName(name);
  if (user.emailVerified) {
    await ensureProfile(user);
    await updateDoc(profileRef(user.uid), { displayName, updatedAt: serverTimestamp() });
  }
  await updateProfile(user, { displayName });
  noteFor(user);
}

// ── Saved essays ─────────────────────────────────────────────────────────

const savedRef = (uid: string, essayId: string) => doc(db, 'users', uid, 'bookmarks', essayId);

/** Saving twice is fine: the first date is kept. */
async function keep(uid: string, essayId: string) {
  const ref = savedRef(uid, essayId);
  if (!(await getDoc(ref)).exists()) await setDoc(ref, { createdAt: serverTimestamp() });
}

/**
 * May this device's copy be changed for this reader? Not after they log out. The
 * note is checked too, because it goes at once when they log out in another tab,
 * while Firebase can take a moment to tell this one.
 */
const mayRemember = (uid: string) => stillHere(uid) && readNote() !== null;

/** Refreshes this device's copy of the reader's saved essays, newest first. */
async function fetchSaved(uid: string) {
  const found = await getDocs(query(collection(db, 'users', uid, 'bookmarks'), orderBy('createdAt', 'desc')));
  if (mayRemember(uid)) writeSaved(found.docs.map((d) => d.id));
}

/** After logging in: save the essay they asked for on the way, then fetch the list. Never blocks logging in. */
async function catchUp(user: User) {
  if (!user.emailVerified) return;
  try {
    const asked = askedToSave();
    if (asked) { await keep(user.uid, asked); askToSave(null); }
    await fetchSaved(user.uid);
  } catch (e) {
    console.warn('Akashic: saved essays could not be fetched.', errorCode(e));
  }
}

/** Saves or removes one essay, or says why this reader cannot yet. */
export async function setSaved(essayId: string, saved: boolean): Promise<'ok' | 'signed-out' | 'unconfirmed'> {
  const user = await currentUser();
  if (!user) return 'signed-out';
  if (!user.emailVerified) return 'unconfirmed';
  await passBotCheck();
  if (saved) await keep(user.uid, essayId); else await deleteDoc(savedRef(user.uid, essayId));
  if (!mayRemember(user.uid)) return 'ok'; // saved to their account, but they have since logged out here
  const others = readSaved().filter((id) => id !== essayId);
  writeSaved(saved ? [essayId, ...others] : others);
  return 'ok';
}

// ── Email and password ───────────────────────────────────────────────────

/** Where the button in Firebase's emails brings the reader back to. */
const returnTo = (path: string) => ({ url: new URL(path, location.origin).href });

/** If this address is not an authorised domain yet, still send the email, just without a way back. */
async function withReturn(send: (settings?: { url: string }) => Promise<void>, path: string) {
  try { await send(returnTo(path)); } catch (e) {
    if (!['auth/unauthorized-continue-uri', 'auth/invalid-continue-uri'].includes(errorCode(e))) throw e;
    await send();
  }
}

export const sendVerification = (user: User) => withReturn((s) => sendEmailVerification(user, s), '/account');

/** Creates the account. `emailSent` is false if the confirmation email failed; the reader can ask for another. */
export async function register(name: string, email: string, password: string) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  let emailSent = true;
  try { await updateProfile(user, { displayName: cleanName(name) }); } catch { /* editable on the account page */ }
  try { await sendVerification(user); } catch { emailSent = false; }
  noteFor(user);
  return { user, emailSent };
}

export async function signIn(email: string, password: string) {
  return welcome((await signInWithEmailAndPassword(auth, email, password)).user);
}

/** Resolves the same way whether or not the address has an account. */
export async function requestPasswordReset(email: string) {
  try {
    await withReturn((s) => sendPasswordResetEmail(auth, email, s), '/sign-in');
  } catch (e) {
    if (errorCode(e) !== 'auth/user-not-found') throw e;
  }
}

/** Asks Firebase whether the email has been confirmed since the page loaded. */
export async function refresh(user: User) {
  await reload(user);
  noteFor(user);
  if (user.emailVerified) {
    await ensureProfile(user);
    await catchUp(user);
  }
  return user;
}

// ── Google ───────────────────────────────────────────────────────────────

/** Thrown when the email already belongs to an account with another sign-in method. */
export class NeedsPassword extends Error {
  constructor(readonly email: string, readonly credential: AuthCredential) { super('needs-password'); }
}

/** Call directly from a click, or the browser will block the window. */
export async function signInWithGoogle() {
  try {
    return await welcome((await signInWithPopup(auth, google(), browserPopupRedirectResolver)).user);
  } catch (e) {
    const err = e as Parameters<typeof GoogleAuthProvider.credentialFromError>[0];
    if (errorCode(e) === 'auth/account-exists-with-different-credential') {
      const credential = GoogleAuthProvider.credentialFromError(err);
      const email = err.customData?.email;
      if (credential && typeof email === 'string') throw new NeedsPassword(email, credential);
    }
    throw e;
  }
}

/** Proves ownership with the existing password, then adds Google to that same account. */
export async function linkGoogle(pending: NeedsPassword, password: string) {
  const { user } = await signInWithEmailAndPassword(auth, pending.email, password);
  await linkWithCredential(user, pending.credential);
  await reload(user);
  return welcome(user);
}

// ── Leaving ──────────────────────────────────────────────────────────────

export async function signOut() {
  await fbSignOut(auth);
  noteFor(null);
}

export const methods = (user: User) => ({
  password: user.providerData.some((p) => p.providerId === EmailAuthProvider.PROVIDER_ID),
  google: user.providerData.some((p) => p.providerId === GoogleAuthProvider.PROVIDER_ID),
});

/**
 * Deletes the Firestore records first, while the reader is still allowed to,
 * then the sign-in account. If an earlier step fails, the later ones wait.
 *
 * Next phase: delete users/{uid}/reactions (lowering the totals) here before
 * opening that switch in firebase/firestore.rules.
 */
export async function deleteAccount(password?: string) {
  const user = auth.currentUser!;
  if (methods(user).password) {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, password ?? ''));
  } else {
    await reauthenticateWithPopup(user, google(), browserPopupRedirectResolver);
  }
  const saved = (await getDocs(collection(db, 'users', user.uid, 'bookmarks'))).docs;
  for (let i = 0; i < saved.length; i += 400) { // a batch holds 500 at most
    const batch = writeBatch(db);
    saved.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  await deleteDoc(profileRef(user.uid));
  await deleteUser(user);
  noteFor(null);
}

// ── Links in emails (/auth/action) ───────────────────────────────────────

export const checkResetCode = (code: string) => verifyPasswordResetCode(auth, code);
export const finishReset = (code: string, password: string) => confirmPasswordReset(auth, code, password);
export const checkCode = (code: string) => checkActionCode(auth, code);
export async function applyCode(code: string) {
  await applyActionCode(auth, code);
  await auth.authStateReady();
  // Signed in on this device already? Then record the confirmation straight away.
  if (auth.currentUser) await refresh(auth.currentUser).catch(() => {});
  return auth.currentUser;
}
