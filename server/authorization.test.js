import assert from 'node:assert/strict';
import test from 'node:test';

import { requireStudent, requireTeacher } from './authorization.js';

test('student cannot bypass teacher authorization with a forged header', () => {
  const req = {
    userRole: 'student',
    headers: { 'x-user-role': 'teacher' },
  };
  let statusCode;
  let responseBody;
  let nextCalled = false;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };

  requireTeacher(req, res, () => {
    nextCalled = true;
  });

  assert.equal(statusCode, 403);
  assert.equal(responseBody.success, false);
  assert.equal(nextCalled, false);
});

test('verified teacher role is allowed', () => {
  let nextCalled = false;
  requireTeacher({ userRole: 'teacher', headers: {} }, {}, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});

test('only verified students can submit activity results', () => {
  let statusCode;
  let nextCalled = false;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  };

  requireStudent({ userRole: 'teacher' }, res, () => {
    nextCalled = true;
  });
  assert.equal(statusCode, 403);
  assert.equal(nextCalled, false);

  requireStudent({ userRole: 'student' }, res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});