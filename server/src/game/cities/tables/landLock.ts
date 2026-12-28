import type { Database } from '../../../database/database.ts';

/** Any number, as long as nothing else in the game uses it to lock the database. */
const LAND_LOCK = 1;

/**
 * Land is taken by one player at a time, so that two of them never get the same place.
 * It has to happen before looking for a free place, and lasts until the transaction ends.
 */
export async function lockLand(transaction: Database): Promise<void> {
  await transaction.$executeRaw`SELECT pg_advisory_xact_lock(${LAND_LOCK})`;
}
