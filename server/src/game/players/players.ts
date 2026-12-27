import { isDuplicate, type Database } from '../../database/database.ts';
import type { Player, PlayerProblem } from './playerTypes.ts';

const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 20;
/** Letters and numbers of any language, with single spaces, dots, hyphens or underscores between them. */
const NAME_PATTERN = /^[\p{L}\p{N}]+(?:[ ._-][\p{L}\p{N}]+)*$/u;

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
  const cleanName = name.normalize('NFKC').trim();
  if (!isValidName(cleanName)) throw new PlayerError('invalidName');
  try {
    const { id } = await database.player.create({
      data: { accountId, name: cleanName, nameKey: cleanName.toLowerCase() },
    });
    return { id, name: cleanName };
  } catch (error) {
    throw isDuplicate(error) ? new PlayerError('nameTaken') : error;
  }
}

export async function findPlayer(database: Database, accountId: string): Promise<Player | undefined> {
  const player = await database.player.findUnique({
    where: { accountId },
    select: { id: true, name: true },
  });
  return player ?? undefined;
}

/** The name of each player, by id. */
export async function findPlayerNames(database: Database, ids: string[]): Promise<Map<string, string>> {
  const players = await database.player.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return new Map(players.map(({ id, name }) => [id, name]));
}

function isValidName(name: string): boolean {
  return name.length >= MIN_NAME_LENGTH && name.length <= MAX_NAME_LENGTH && NAME_PATTERN.test(name);
}
