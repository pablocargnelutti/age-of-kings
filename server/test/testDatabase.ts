import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { loadConfig } from '../src/config/config.ts';
import { openDatabase, type PrismaClient } from '../src/database/database.ts';

/**
 * Opens an empty database that is only for tests: the one of the settings with `_test` after its name.
 * Test files run at the same time, so only one of them can use it.
 */
export async function openTestDatabase(): Promise<PrismaClient> {
  const url = new URL(loadConfig().databaseUrl);
  url.pathname += '_test';

  const serverDirectory = path.join(import.meta.dirname, '..');
  const prisma = path.join(serverDirectory, 'node_modules/prisma/build/index.js');
  // Creates the database the first time.
  execFileSync(process.execPath, [prisma, 'migrate', 'deploy'], {
    cwd: serverDirectory,
    env: { ...process.env, DATABASE_URL: url.href },
    stdio: ['ignore', 'ignore', 'inherit'],
  });

  const database = await openDatabase(url.href);
  await database.$executeRaw`TRUNCATE accounts, sessions, players`;
  return database;
}
