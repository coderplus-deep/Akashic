import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problemsIn, toSubmission } from '../../src/lib/feedback/letter.ts';

const letter = { topic: 'An essay', message: ' I disagree with the third part. ', name: '', email: '' };

test('a message on its own is enough', () => {
  assert.deepEqual(problemsIn(letter), {});
});
test('an empty message and a mistyped address are both caught', () => {
  assert.deepEqual(Object.keys(problemsIn({ ...letter, message: ' \n ', email: 'reader@' })), ['message', 'email']);
});
test('a name or address left empty is not sent', () => {
  assert.deepEqual(toSubmission(letter, 'k'), {
    access_key: 'k', subject: 'Akashic feedback: An essay', topic: 'An essay', message: 'I disagree with the third part.',
  });
});
test('an address is sent as `email`, which Web3Forms replies to', () => {
  const sent = toSubmission({ ...letter, name: ' Asha ', email: ' asha@example.com ' }, 'k');
  assert.equal(sent.email, 'asha@example.com');
  assert.equal(sent.name, 'Asha');
});
