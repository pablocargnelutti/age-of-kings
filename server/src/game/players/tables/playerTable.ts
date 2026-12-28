import type { Database } from '../../../database/database.ts';
import type { Player } from '../types/playerTypes.ts';

export async function insertPlayer(database: Database, accountId: string, name: string): Promise<Player> {
  const { id } = await database.player.create({ data: { accountId, name, nameKey: name.toLowerCase() } });
  return { id, name };
}

export async function findPlayerOfAccount(database: Database, accountId: string): Promise<Player | undefined> {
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
