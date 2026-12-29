import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function loadEnvironment() {
  const file = resolve(root, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
}

export function npm(args, options = {}) {
  const cli = process.env.npm_execpath || resolve(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js');
  if (!existsSync(cli)) throw new Error('npm introuvable. Lancer ce script depuis npm run.');
  return spawn(process.execPath, [cli, ...args], {
    cwd: root,
    stdio: 'inherit',
    windowsHide: true,
    env: process.env,
    ...options,
  });
}

export async function runNpm(args, options = {}) {
  const child = npm(args, options);
  await new Promise((resolvePromise, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => code === 0
      ? resolvePromise()
      : reject(new Error(`Échec npm ${args.join(' ')} (${signal || code})`)));
  });
}
