import { createHash, randomBytes } from 'node:crypto';
import type { Database } from '../database/database.ts';

const DAY = 24 * 60 * 60 * 1000;
/** A session ends after this long without playing. */
export const SESSION_LENGTH = 30 * DAY;
/** Using a session makes it last longer again, but it is saved at most this often. */
const RENEW_INTERVAL = DAY;

export interface ActiveSession {
  accountId: string;
  /** Whether it now lasts longer, so the browser has to be told. */
  renewed: boolean;
}

/** Returns the token that proves who the browser is. It is not saved anywhere else. */
export async function startSession(database: Database, accountId: string, now = Date.now()): Promise<string> {
  await database.session.deleteMany({ where: { accountId, expiresAt: { lte: new Date(now) } } });
  const token = randomBytes(32).toString('base64url');
  await database.session.create({
    data: { tokenHash: hashToken(token), accountId, expiresAt: new Date(now + SESSION_LENGTH) },
  });
  return token;
}

/** Returns `undefined` if the session does not exist or has ended. */
export async function resumeSession(
  database: Database,
  token: string,
  now = Date.now(),
): Promise<ActiveSession | undefined> {
  const tokenHash = hashToken(token);
  const session = await database.session.findUnique({ where: { tokenHash } });
  if (!session || session.expiresAt.getTime() <= now) return undefined;

  const renewed = session.expiresAt.getTime() < now + SESSION_LENGTH - RENEW_INTERVAL;
  if (renewed) {
    // `updateMany` does not fail if the session was closed in the meantime.
    await database.session.updateMany({
      where: { tokenHash },
      data: { expiresAt: new Date(now + SESSION_LENGTH) },
    });
  }
  return { accountId: session.accountId, renewed };
}

export async function endSession(database: Database, token: string): Promise<void> {
  await database.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

/** A fast hash is enough: a token is random, so it cannot be guessed like a password. */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}
