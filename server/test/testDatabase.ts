import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { loadConfig } from '../src/config/config.ts';
import { openDatabase, type PrismaClient } from '../src/database/database.ts';

/**
 * Opens an empty database that is only for tests: the one of the settings with `_test_` and `name` after its name.
 * Test files run at the same time, so each one needs its own name.
 */
export async function openTestDatabase(name: string): Promise<PrismaClient> {
  const url = new URL(loadConfig().databaseUrl);
  url.pathname += `_test_${name}`;

  const serverDirectory = path.join(import.meta.dirname, '..');
  const prisma = path.join(serverDirectory, 'node_modules/prisma/build/index.js');
  // Creates the database the first time.
  execFileSync(process.execPath, [prisma, 'migrate', 'deploy'], {
    cwd: serverDirectory,
    env: { ...process.env, DATABASE_URL: url.href },
    stdio: ['ignore', 'ignore', 'inherit'],
  });

  const database = await openDatabase(url.href);
  await clearDatabase(database);
  return database;
}

export async function clearDatabase(database: PrismaClient): Promise<void> {
  // Everything belongs to an account, so this empties every table.
  await database.$executeRaw`TRUNCATE accounts CASCADE`;
}
