import type { Database } from '../../../database/database.ts';
import type { Player } from '../../players/types/playerTypes.ts';
import type { PlayerResearch } from '../types/researchTypes.ts';

/** What a player has studied, also what is not finished yet. It is the same for all their cities. */
export async function findPlayerResearch(database: Database, player: Player): Promise<PlayerResearch[]> {
  const found = await database.playerResearch.findMany({
    where: { playerId: player.id },
    orderBy: { finishedAt: 'asc' },
    select: { research: true, buildingId: true, createdAt: true, finishedAt: true },
  });
  return found.map(({ createdAt, ...research }) => ({ ...research, startedAt: createdAt }));
}

export async function savePlayerResearch(database: Database, player: Player, { startedAt, ...research }: PlayerResearch): Promise<void> {
  await database.playerResearch.create({ data: { ...research, createdAt: startedAt, playerId: player.id } });
}

/** Forgets what is being studied in a building. What is already finished stays. Returns whether there was something. */
export async function deleteStudy(database: Database, buildingId: string, now: Date): Promise<boolean> {
  const { count } = await database.playerResearch.deleteMany({ where: { buildingId, finishedAt: { gt: now } } });
  return count > 0;
}
