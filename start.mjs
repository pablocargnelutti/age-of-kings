// Starts the server and the web client together. Ctrl+C stops both.
// Usage: node start.mjs
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

const { HOST = '127.0.0.1', PORT = '3100' } = process.env;
const serverHost = HOST === '0.0.0.0' ? '127.0.0.1' : HOST;

// The programs run directly instead of through `npm run dev`, so that stopping them leaves nothing behind.
const parts = [
  { name: 'server', color: 36, args: ['--watch', 'src/main.ts'], env: {} },
  {
    name: 'web',
    color: 35,
    args: ['node_modules/vite/bin/vite.js'],
    // The web client has to find the server when HOST or PORT change.
    env: { SERVER_URL: process.env.SERVER_URL ?? `http://${serverHost}:${PORT}` },
  },
].map((part) => ({ ...part, cwd: path.join(import.meta.dirname, part.name) }));

for (const { name, cwd } of parts) {
  if (hasCurrentDependencies(cwd)) continue;
  console.log(`Installing the dependencies of ${name}...`);
  const { status } = spawnSync('npm install', { cwd, stdio: 'inherit', shell: true });
  if (status !== 0) {
    console.error(`Could not install the dependencies of ${name}`);
    process.exit(1);
  }
}

console.log('Updating the database...');
const migration = spawnSync('npm run --silent migrate', { cwd: parts[0].cwd, stdio: 'inherit', shell: true });
if (migration.status !== 0) {
  console.error('Could not update the database. If PostgreSQL is not running, start it with: docker compose up -d');
  process.exit(1);
}

/** False if they are missing, or if `package-lock.json` changed after installing them. */
function hasCurrentDependencies(cwd) {
  const installed = path.join(cwd, 'node_modules/.package-lock.json');
  if (!existsSync(installed)) return false;
  return statSync(installed).mtimeMs >= statSync(path.join(cwd, 'package-lock.json')).mtimeMs;
}

const children = [];
let stopping = false;

function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) child.kill();
}

for (const { name, color, cwd, args, env } of parts) {
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);

  const prefix = process.stdout.isTTY ? `\x1b[${color}m[${name}]\x1b[0m` : `[${name}]`;
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on('line', (line) => console.log(`${prefix} ${line}`));
  }

  child.on('error', (error) => {
    console.error(`${prefix} ${error.message}`);
    stop(1);
  });
  child.on('exit', (code) => {
    if (!stopping) console.error(`${prefix} stopped with code ${code}, stopping everything`);
    stop(code || 1);
  });
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(0));
