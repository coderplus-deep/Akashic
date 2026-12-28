// After logging in, readers go back to where they were, and never to another site.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeNext } from '../../src/lib/accounts/reader.ts';

const SITE = 'https://akashic.example';
Object.assign(globalThis, { location: new URL(SITE) });

test('pages on this site are kept', () => {
  for (const path of ['/', '/essays/water', '/search?q=gold#top', '/essays/a//b', '/search?q=//x']) assert.equal(safeNext(path), path);
});

test('links to other sites are refused, however they are written', () => {
  const crafted = [
    'https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)',
    '/.//evil.example', '/..//evil.example', '/essays/..//evil.example', '/.\\/evil.example', '/%2e//evil.example', '/.///evil.example',
  ];
  for (const link of crafted) assert.equal(safeNext(link), null, link);
});

test('account pages are never a destination', () => {
  for (const path of ['/sign-in', '/account', '/essays/../register', '/auth/action']) assert.equal(safeNext(path), null, path);
});
