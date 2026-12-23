/**
 * Firestore security rules, run against the local emulator.
 *   npm run test:rules   (needs Java 25 or newer)
 */
import { after, before, beforeEach, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch,
} from 'firebase/firestore';

const shipped = readFileSync('firebase/firestore.rules', 'utf8');
const opened = shipped
  .replace('function reactionsOpen() { return false; }', 'function reactionsOpen() { return true; }');

const ZERO = { up: 0, heart: 0, down: 0, laugh: 0, brain: 0 };
const profile = (over = {}) => ({ displayName: 'Ada Lovelace', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...over });

/** A database handle for a signed-in reader. */
const as = (env, uid, verified = true) => env.authenticatedContext(uid, { email: `${uid}@example.com`, email_verified: verified }).firestore();
const seed = (env, path, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), data));

describe('rules as shipped', () => {
  let env;
  before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-akashic', firestore: { rules: shipped } }); });
  after(() => env.cleanup());
  beforeEach(() => env.clearFirestore());

  it('lets a confirmed reader create, read, rename and delete their profile', async () => {
    const me = doc(as(env, 'ada'), 'users/ada');
    await assertSucceeds(setDoc(me, profile()));
    await assertSucceeds(getDoc(me));
    await assertSucceeds(updateDoc(me, { displayName: 'Ada', updatedAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(me));
  });
  it('refuses a profile until the email is confirmed', () =>
    assertFails(setDoc(doc(as(env, 'ada', false), 'users/ada'), profile())));
  it('keeps profiles private', async () => {
    await seed(env, 'users/ada', { displayName: 'Ada', createdAt: Timestamp.now(), updatedAt: Timestamp.now() });
    const bob = as(env, 'bob');
    await assertFails(getDoc(doc(bob, 'users/ada')));
    await assertFails(getDocs(collection(bob, 'users')));
    await assertFails(setDoc(doc(bob, 'users/ada'), profile()));
    await assertFails(deleteDoc(doc(bob, 'users/ada')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/ada')));
  });
  it('refuses extra fields, bad names and forged dates', async () => {
    const me = doc(as(env, 'ada'), 'users/ada');
    await assertFails(setDoc(me, profile({ password: 'secret' })));
    await assertFails(setDoc(me, profile({ role: 'admin' })));
    await assertFails(setDoc(me, profile({ displayName: '' })));
    await assertFails(setDoc(me, profile({ displayName: 'x'.repeat(81) })));
    await assertFails(setDoc(me, profile({ displayName: 7 })));
    await assertFails(setDoc(me, profile({ createdAt: Timestamp.fromMillis(0) })));
    await assertSucceeds(setDoc(me, profile()));
    await assertFails(updateDoc(me, { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  });
  it('lets a confirmed reader save, list and remove essays', async () => {
    const db = as(env, 'ada');
    const mark = doc(db, 'users/ada/bookmarks/on-orbits');
    await assertSucceeds(setDoc(mark, { createdAt: serverTimestamp() }));
    await assertSucceeds(getDocs(collection(db, 'users/ada/bookmarks')));
    await assertSucceeds(deleteDoc(mark));
  });
  it('keeps saved essays private', async () => {
    await seed(env, 'users/ada/bookmarks/on-orbits', { createdAt: Timestamp.now() });
    for (const db of [as(env, 'bob'), env.unauthenticatedContext().firestore()]) {
      await assertFails(getDocs(collection(db, 'users/ada/bookmarks')));
      await assertFails(getDocs(collectionGroup(db, 'bookmarks')));
      await assertFails(getDoc(doc(db, 'users/ada/bookmarks/on-orbits')));
      await assertFails(setDoc(doc(db, 'users/ada/bookmarks/another'), { createdAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(db, 'users/ada/bookmarks/on-orbits')));
    }
  });
  it('refuses unconfirmed readers, extra fields, forged dates and odd IDs', async () => {
    const at = (id, verified) => doc(as(env, 'ada', verified), `users/ada/bookmarks/${id}`);
    await assertFails(setDoc(at('on-orbits', false), { createdAt: serverTimestamp() }));
    await assertFails(setDoc(at('on-orbits'), { createdAt: serverTimestamp(), note: 'x' }));
    await assertFails(setDoc(at('on-orbits'), {}));
    await assertFails(setDoc(at('on-orbits'), { createdAt: Timestamp.fromMillis(0) }));
    await assertFails(setDoc(at('Not an essay'), { createdAt: serverTimestamp() }));
    await assertFails(setDoc(at('x'.repeat(151)), { createdAt: serverTimestamp() }));
  });
  it('keeps reactions and totals closed until the next phase', async () => {
    await seed(env, 'essayStats/orbits', { reactions: ZERO });
    const db = as(env, 'ada');
    await assertFails(setDoc(doc(db, 'users/ada/reactions/orbits'), { kind: 'up', updatedAt: serverTimestamp() }));
    await assertFails(getDoc(doc(db, 'essayStats/orbits')));
    await assertFails(updateDoc(doc(db, 'essayStats/orbits'), { 'reactions.up': 1 }));
  });
  it('refuses every other collection', async () => {
    const db = as(env, 'ada');
    await assertFails(getDoc(doc(db, 'anything/else')));
    await assertFails(setDoc(doc(db, 'anything/else'), { a: 1 }));
  });
});

describe('next phase, with the switch open', () => {
  let env;
  before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-akashic-next', firestore: { rules: opened } }); });
  after(() => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await seed(env, 'essayStats/orbits', { reactions: ZERO }); });

  /** One batch: the reader's reaction and the totals they claim result from it. */
  const react = (uid, kind, reactions, verified = true) => {
    const db = as(env, uid, verified);
    const b = writeBatch(db);
    const mine = doc(db, `users/${uid}/reactions/orbits`);
    if (kind) b.set(mine, { kind, updatedAt: serverTimestamp() }); else b.delete(mine);
    b.update(doc(db, 'essayStats/orbits'), { reactions });
    return b.commit();
  };

  it('moves a total by exactly one with a reaction, a change and a removal', async () => {
    await assertSucceeds(react('ada', 'up', { ...ZERO, up: 1 }));
    await assertSucceeds(react('bob', 'up', { ...ZERO, up: 2 }));
    await assertSucceeds(react('ada', 'brain', { ...ZERO, up: 1, brain: 1 }));
    await assertSucceeds(react('ada', null, { ...ZERO, up: 1 }));
  });
  it('refuses inflated, mismatched, repeated and unconfirmed reactions', async () => {
    await assertFails(react('ada', 'up', { ...ZERO, up: 5 }));
    await assertFails(react('ada', 'up', { ...ZERO, heart: 1 }));
    await assertFails(react('ada', 'up', { ...ZERO, up: 1, heart: 1 }));
    await assertFails(react('ada', 'up', { ...ZERO, up: 1, extra: 9 }));
    await assertFails(react('ada', 'party', { ...ZERO, party: 1 }));
    await assertFails(react('ada', 'up', { ...ZERO, up: 1 }, false));
    await assertSucceeds(react('ada', 'up', { ...ZERO, up: 1 }));
    await assertFails(react('ada', 'up', { ...ZERO, up: 2 }));
  });
  it('refuses a reaction without its total, and a total without its reaction', async () => {
    const db = as(env, 'ada');
    await assertFails(setDoc(doc(db, 'users/ada/reactions/orbits'), { kind: 'up', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db, 'essayStats/orbits'), { reactions: { ...ZERO, up: 1 } }));
    await assertFails(setDoc(doc(db, 'essayStats/invented'), { reactions: ZERO }));
    await assertFails(deleteDoc(doc(db, 'essayStats/orbits')));
  });
  it('shows totals to everyone but never who reacted', async () => {
    await react('ada', 'up', { ...ZERO, up: 1 });
    const visitor = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(visitor, 'essayStats/orbits')));
    await assertFails(getDoc(doc(visitor, 'users/ada/reactions/orbits')));
    await assertFails(getDoc(doc(as(env, 'bob'), 'users/ada/reactions/orbits')));
  });
});
