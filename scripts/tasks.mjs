import { npm, runNpm, root, loadEnvironment } from './process.mjs';

loadEnvironment();
const task = process.argv[2];
const commands = {
  install: [
    ['--prefix', 'backend', 'ci'],
    ['--prefix', 'frontend', 'ci'],
    ['--prefix', 'backend', 'run', 'prisma:generate'],
  ],
  build: [
    ['--prefix', 'backend', 'run', 'prisma:generate'],
    ['--prefix', 'backend', 'run', 'build'],
    ['--prefix', 'frontend', 'run', 'build'],
  ],
  lint: [
    ['--prefix', 'backend', 'run', 'lint'],
    ['--prefix', 'frontend', 'run', 'lint'],
  ],
  test: [
    ['run', 'test:architecture'],
    ['--prefix', 'backend', 'test'],
    ['--prefix', 'frontend', 'test', '--', '--watch=false'],
  ],
  db: [
    ['--prefix', 'backend', 'run', 'prisma:generate'],
    ['--prefix', 'backend', 'run', 'db:migrate'],
    ['--prefix', 'backend', 'run', 'db:seed'],
  ],
  integration: [
    ['--prefix', 'backend', 'run', 'db:migrate'],
    ['--prefix', 'backend', 'run', 'test:integration'],
  ],
};

async function execute(name) {
  if (!commands[name]) throw new Error(`Tâche inconnue : ${name}`);
  for (const args of commands[name]) await runNpm(args);
}

async function dev() {
  const children = [
    npm(['--prefix', 'backend', 'run', 'start:dev']),
    npm(['--prefix', 'frontend', 'start']),
  ];
  let stopping = false;
  const stop = (exitCode = 0) => {
    if (stopping) return;
    stopping = true;
    for (const child of children) child.kill('SIGTERM');
    process.exitCode = exitCode;
  };
  process.once('SIGINT', () => stop());
  process.once('SIGTERM', () => stop());
  await Promise.all(children.map(child => new Promise((resolvePromise, reject) => {
    child.once('error', error => { stop(1); reject(error); });
    child.once('exit', code => { stop(code || 0); resolvePromise(); });
  })));
}

try {
  if (task === 'dev') await dev();
  else if (task === 'verify') {
    await execute('lint');
    await execute('test');
    await execute('build');
  } else await execute(task);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
