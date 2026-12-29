const CLIENT_ABORT_CODES = new Set([
  'ECONNRESET',
  'EPIPE',
  'ERR_STREAM_PREMATURE_CLOSE',
  'ABORT_ERR',
]);

/**
 * Returns true only for benign Node.js / HTTP client-disconnect abort errors
 * (e.g. closing a tab, reloading an iframe, or cancelling an in-flight request).
 * Real application exceptions always return false so they remain visible.
 */
export function isClientAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { message?: unknown; code?: unknown; name?: unknown };
  const message =
    typeof record.message === 'string' ? record.message.trim().toLowerCase() : '';
  const code = typeof record.code === 'string' ? record.code : '';
  const name = typeof record.name === 'string' ? record.name : '';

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

/**
 * Filters benign client-disconnect Error: aborted events at process.emit while
 * keeping process.listeners() untouched and forwarding every real error unchanged.
 */
export function installAbortErrorGuard(): void {
  const globalRef = globalThis as typeof globalThis & { [GUARD_FLAG]?: boolean };
  if (globalRef[GUARD_FLAG]) {
    return;
  }
  globalRef[GUARD_FLAG] = true;

  const originalEmit = process.emit.bind(process) as (
    event: string | symbol,
    ...args: unknown[]
  ) => boolean;

  process.emit = ((event: string | symbol, ...args: unknown[]) => {
    if (
      (event === 'uncaughtException' || event === 'unhandledRejection') &&
      isClientAbortError(args[0])
    ) {
      return true;
    }
    return originalEmit(event, ...args);
  }) as typeof process.emit;
}
