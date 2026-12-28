import type { Database } from '../../../database/database.ts';
import type { Player } from '../../players/types/playerTypes.ts';
import type { PlayerResearch } from '../types/researchTypes.ts';

/** What a player has studied, also what is not finished yet. It is the same for all their cities. */
export async function findPlayerResearch(database: Database, player: Player): Promise<PlayerResearch[]> {
  return database.playerResearch.findMany({
    where: { playerId: player.id },
    orderBy: { finishedAt: 'asc' },
    select: { research: true, buildingId: true, finishedAt: true },
  });
}

export async function savePlayerResearch(database: Database, player: Player, started: PlayerResearch): Promise<void> {
  await database.playerResearch.create({ data: { ...started, playerId: player.id } });
}

/** Forgets what is being studied in a building. What is already finished stays. Returns whether there was something. */
export async function deleteStudy(database: Database, buildingId: string, now: Date): Promise<boolean> {
  const { count } = await database.playerResearch.deleteMany({ where: { buildingId, finishedAt: { gt: now } } });
  return count > 0;
}
