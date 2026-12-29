export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { installAbortErrorGuard } = await import('./lib/server/abort-guard');
    installAbortErrorGuard();
  }
}
