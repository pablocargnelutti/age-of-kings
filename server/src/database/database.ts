import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from './generated/client.ts';

/** The whole database, or a transaction in it. */
export type Database = Prisma.TransactionClient;

export type { PrismaClient };

/** Opens the database, and fails if it does not answer. */
export async function openDatabase(url: string): Promise<PrismaClient> {
  const database = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    await database.$queryRaw`SELECT 1`;
  } catch (cause) {
    await database.$disconnect();
    // The address is left out because it holds the password.
    throw new Error('Cannot open the database. Is PostgreSQL running, and is DATABASE_URL right?', { cause });
  }
  return database;
}

/** Whether a write failed because a value that has to be unique was already there. */
export function isDuplicate(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
