import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problemsIn, toSubmission } from '../../src/lib/feedback/letter.ts';

const letter = { topic: 'An essay', message: ' I disagree with the third part. ', name: ' Asha ', email: '' };

test('a message and a name are enough', () => {
  assert.deepEqual(problemsIn(letter), {});
});
test('an empty message, a missing name and a mistyped address are all caught', () => {
  assert.deepEqual(Object.keys(problemsIn({ ...letter, message: ' \n ', name: ' ', email: 'reader@' })), ['message', 'name', 'email']);
});
test('an address left empty is not sent', () => {
  assert.deepEqual(toSubmission(letter, 'k'), {
    access_key: 'k', subject: 'Akashic feedback: An essay', topic: 'An essay', message: 'I disagree with the third part.', name: 'Asha',
  });
});
test('an address is sent as `email`, which Web3Forms replies to', () => {
  const sent = toSubmission({ ...letter, email: ' asha@example.com ' }, 'k');
  assert.equal(sent.email, 'asha@example.com');
});
