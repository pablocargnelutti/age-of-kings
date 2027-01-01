import type { Database } from '../../../database/database.ts';
import type { MapPlace } from '../../map/types/mapTypes.ts';
import type { Player } from '../../players/types/playerTypes.ts';

export async function hasCity(database: Database, player: Player, mapId: string): Promise<boolean> {
  const count = await database.city.count({ where: { playerId: player.id, mapId } });
  return count > 0;
}

/** Returns the id of the new city. */
export async function insertCity(
  database: Database,
  player: Player,
  mapId: string,
  { x, y }: MapPlace,
): Promise<string> {
  const { id } = await database.city.create({ data: { playerId: player.id, mapId, x, y }, select: { id: true } });
  return id;
}

/** The center of every city of a map. */
export async function findCityCenters(database: Database, mapId: string): Promise<MapPlace[]> {
  return database.city.findMany({ where: { mapId }, select: { x: true, y: true } });
}

/** Every city of a map with its buildings, the oldest first. */
export async function findCitiesOfMap(database: Database, mapId: string) {
  return database.city.findMany({
    where: { mapId },
    orderBy: { id: 'asc' },
    select: {
      id: true,
      playerId: true,
      x: true,
      y: true,
      buildings: {
        orderBy: { id: 'asc' },
        select: { id: true, type: true, x: true, y: true, turn: true, createdAt: true, finishedAt: true },
      },
    },
  });
}
