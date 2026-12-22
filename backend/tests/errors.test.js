import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../src/middleware/asyncHandler.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { AppError } from '../src/lib/errors.js';

test('controller errors go to middleware exactly once', async () => {
  const calls = [];
  const error = new AppError('Missing', 404);
  await handle(async () => {
    throw error;
  })({}, {}, (value) => calls.push(value));
  assert.deepEqual(calls, [error]);
});
test('database errors do not disclose internal messages', () => {
  const res = {
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
    },
  };
  errorHandler(new Error('private data'), { method: 'GET' }, res);
  assert.equal(res.code, 500);
  assert.equal(res.body.message, 'Internal server error');
});
test('duplicate keys return conflict', () => {
  const res = {
    status(code) {
      this.code = code;
      return this;
    },
    json() {},
  };
  errorHandler({ code: '23505' }, { method: 'POST' }, res);
  assert.equal(res.code, 409);
});
