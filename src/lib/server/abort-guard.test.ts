import test from 'node:test';
import assert from 'node:assert/strict';
import { installAbortErrorGuard, isClientAbortError } from './abort-guard';

test('isClientAbortError matches benign client disconnect errors', () => {
  assert.equal(isClientAbortError(new Error('aborted')), true);

  const connReset = Object.assign(new Error('aborted'), { code: 'ECONNRESET' });
  assert.equal(isClientAbortError(connReset), true);

  const epipe = Object.assign(new Error(''), { code: 'EPIPE' });
  assert.equal(isClientAbortError(epipe), true);

  const premature = Object.assign(new Error('Premature close'), {
    code: 'ERR_STREAM_PREMATURE_CLOSE',
  });
  assert.equal(isClientAbortError(premature), true);

  const abortErr = Object.assign(new Error('This operation was aborted'), {
    name: 'AbortError',
  });
  assert.equal(isClientAbortError(abortErr), true);
});

test('isClientAbortError rejects real application errors', () => {
  assert.equal(isClientAbortError(null), false);
  assert.equal(isClientAbortError('aborted'), false);
  assert.equal(isClientAbortError(new TypeError('Cannot read properties of undefined')), false);
  assert.equal(isClientAbortError(new Error('Database connection failed')), false);
  assert.equal(
    isClientAbortError(Object.assign(new Error('aborted'), { code: 'ERR_INVALID_ARG_TYPE' })),
    false
  );
});

test('installAbortErrorGuard ignores Error: aborted and forwards real errors', () => {
  installAbortErrorGuard();
  const seen: unknown[] = [];
  const handler = (err: Error) => {
    seen.push(err);
  };
  const existing = process.listeners('uncaughtException');
  process.removeAllListeners('uncaughtException');
  process.on('uncaughtException', handler);
  const emit = process.emit as (event: string, ...args: unknown[]) => boolean;
  try {
    const abortHandled = emit.call(
      process,
      'uncaughtException',
      new Error('aborted'),
      'uncaughtException'
    );
    const realErr = new TypeError('real bug');
    const realHandled = emit.call(
      process,
      'uncaughtException',
      realErr,
      'uncaughtException'
    );
    assert.equal(abortHandled, true);
    assert.equal(realHandled, true);
    assert.equal(seen.length, 1);
    assert.equal(seen[0], realErr);
    assert.ok(process.listeners('uncaughtException').includes(handler));
  } finally {
    process.removeListener('uncaughtException', handler);
    for (const listener of existing) {
      process.on('uncaughtException', listener);
    }
  }
});
