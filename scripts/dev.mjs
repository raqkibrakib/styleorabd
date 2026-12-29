import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const rawArgs = process.argv.slice(2);
let port = process.env.PORT && process.env.PORT !== '8080' ? process.env.PORT : '3000';
let host = '0.0.0.0';

for (let i = 0; i < rawArgs.length; i += 1) {
  const arg = rawArgs[i];
  if ((arg === '--port' || arg === '-p') && rawArgs[i + 1]) {
    port = rawArgs[i + 1];
    i += 1;
  } else if (arg.startsWith('--port=')) {
    port = arg.split('=')[1] || port;
  } else if ((arg === '--host' || arg === '-H') && rawArgs[i + 1]) {
    host = rawArgs[i + 1];
    i += 1;
  } else if (arg.startsWith('--host=')) {
    host = arg.split('=')[1] || host;
  }
}

const lockPath = path.join(process.cwd(), '.next', 'dev', 'lock');
try {
  if (fs.existsSync(lockPath)) {
    fs.unlinkSync(lockPath);
  }
} catch {
  // ignore lock cleanup errors
}

const guardFileUrl = pathToFileURL(path.join(process.cwd(), 'scripts', 'abort-guard.mjs')).href;
const importFlag = `--import ${guardFileUrl}`;
const existingNodeOptions = process.env.NODE_OPTIONS || '';
const nextNodeOptions = existingNodeOptions.includes(guardFileUrl)
  ? existingNodeOptions
  : [existingNodeOptions, importFlag].filter(Boolean).join(' ');

const nextBin = path.join(process.cwd(), 'node_modules', '.bin', 'next');
const child = spawn(nextBin, ['dev', '-p', port, '-H', host], {
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: port,
    NODE_OPTIONS: nextNodeOptions,
  },
});

for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => {
    child.kill(sig);
  });
}

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
