const CLIENT_ABORT_CODES = new Set([
  'ECONNRESET',
  'EPIPE',
  'ERR_STREAM_PREMATURE_CLOSE',
  'ABORT_ERR',
]);

function isClientAbortError(err) {
  if (!err || typeof err !== 'object') return false;
  const message =
    typeof err.message === 'string' ? err.message.trim().toLowerCase() : '';
  const code = typeof err.code === 'string' ? err.code : '';
  const name = typeof err.name === 'string' ? err.name : '';

  if (message === 'aborted' && (!code || CLIENT_ABORT_CODES.has(code))) {
    return true;
  }

  if (
    CLIENT_ABORT_CODES.has(code) &&
    (message === '' ||
      message === 'aborted' ||
      message.includes('socket hang up') ||
      message.includes('premature close'))
  ) {
    return true;
  }

  if (name === 'AbortError' && message.includes('aborted')) {
    return true;
  }

  return false;
}

const GUARD_FLAG = '__styleoraAbortEmitGuardInstalled__';
if (!globalThis[GUARD_FLAG]) {
  globalThis[GUARD_FLAG] = true;
  const originalEmit = process.emit;
  process.emit = function (event, ...args) {
    if (
      (event === 'uncaughtException' || event === 'unhandledRejection') &&
      isClientAbortError(args[0])
    ) {
      return true;
    }
    return originalEmit.call(this, event, ...args);
  };
}
