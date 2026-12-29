import EmbeddedPostgres from 'embedded-postgres';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { root, loadEnvironment } from './process.mjs';

loadEnvironment();
if (process.env.NODE_ENV === 'production') throw new Error('Le PostgreSQL embarqué est réservé au développement et aux tests.');
const databaseDir = resolve(root, '.local', 'postgres');
mkdirSync(databaseDir, { recursive: true });
const user = process.env.LOCAL_DB_USER || 'aura';
const password = process.env.LOCAL_DB_PASSWORD || 'aura_dev_only';
const port = Number(process.env.LOCAL_DB_PORT || 54329);
const database = process.env.LOCAL_DB_NAME || 'aura';
if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(database)) throw new Error('Nom de base locale invalide.');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('LOCAL_DB_PORT invalide.');

const pg = new EmbeddedPostgres({
  databaseDir,
  user,
  password,
  port,
  persistent: true,
  authMethod: 'scram-sha-256',
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  postgresFlags: ['-h', '127.0.0.1'],
  autoRehydrateSymlinks: true,
  onLog: message => console.log(String(message).trim()),
  onError: message => console.error(String(message).trim()),
});

let started = false;
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  if (started) await pg.stop();
}
process.once('SIGINT', () => { void stop(); });
process.once('SIGTERM', () => { void stop(); });

try {
  if (!existsSync(resolve(databaseDir, 'PG_VERSION'))) await pg.initialise();
  await pg.start();
  started = true;
  const client = pg.getPgClient();
  await client.connect();
  try {
    const result = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
    if (result.rowCount === 0) await client.query(`CREATE DATABASE "${database}"`);
  } finally {
    await client.end();
  }
  console.log(`PostgreSQL local prêt sur 127.0.0.1:${port}, base ${database}. Ctrl+C pour arrêter.`);
  // Maintenir le processus propriétaire actif jusqu'à son arrêt explicite.
  const keepAlive = setInterval(() => {}, 60_000);
  process.once('SIGINT', () => clearInterval(keepAlive));
  process.once('SIGTERM', () => clearInterval(keepAlive));
} catch (error) {
  console.error(error);
  await stop();
  process.exitCode = 1;
}
