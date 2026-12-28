import { isDuplicate, type Database } from '../../database/database.ts';
import { cleanPlayerName, isValidPlayerName } from './logic/playerNames.ts';
import { findPlayerOfAccount, insertPlayer } from './tables/playerTable.ts';
import type { Player, PlayerProblem } from './types/playerTypes.ts';

/** A player cannot be created as asked. */
export class PlayerError extends Error {
  override name = 'PlayerError';
  readonly problem: PlayerProblem;

  constructor(problem: PlayerProblem) {
    super(`Player rejected: ${problem}`);
    this.problem = problem;
  }
}

/** The game only uses `accountId` to find the player again. */
export async function createPlayer(database: Database, accountId: string, name: string): Promise<Player> {
  const cleanName = cleanPlayerName(name);
  if (!isValidPlayerName(cleanName)) throw new PlayerError('invalidName');
  try {
    return await insertPlayer(database, accountId, cleanName);
  } catch (error) {
    throw isDuplicate(error) ? new PlayerError('nameTaken') : error;
  }
}

export async function findPlayer(database: Database, accountId: string): Promise<Player | undefined> {
  return findPlayerOfAccount(database, accountId);
}
