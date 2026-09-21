import assert from 'node:assert/strict';
import test from 'node:test';

import { getPrimaryEmailAddress, getStudentDisplayName } from './studentIdentity.js';

test('uses the verified account name when available', () => {
  assert.equal(
    getStudentDisplayName({
      firstName: 'Ada',
      lastName: 'Lovelace',
      username: 'ada',
      emailAddresses: [{ id: 'email-1', emailAddress: 'ada@example.com' }],
      primaryEmailAddressId: 'email-1',
    }),
    'Ada Lovelace',
  );
});

test('falls back to the primary verified email address', () => {
  assert.equal(
    getStudentDisplayName({
      firstName: null,
      lastName: null,
      username: null,
      emailAddresses: [
        { id: 'email-1', emailAddress: 'other@example.com' },
        { id: 'email-2', emailAddress: 'student@example.com' },
      ],
      primaryEmailAddressId: 'email-2',
    }),
    'student@example.com',
  );
});

test('does not expose an account ID when identity details are unavailable', () => {
  assert.equal(getStudentDisplayName({ emailAddresses: [] }), 'Unknown student');
});

test('returns the primary verified email address for result delivery', () => {
  assert.equal(
    getPrimaryEmailAddress({
      emailAddresses: [
        { id: 'email-1', emailAddress: 'other@example.com' },
        { id: 'email-2', emailAddress: 'student@example.com' },
      ],
      primaryEmailAddressId: 'email-2',
    }),
    'student@example.com',
  );
});