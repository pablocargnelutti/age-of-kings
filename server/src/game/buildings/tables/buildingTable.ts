import type { Database } from '../../../database/database.ts';
import { getFootprint } from '../logic/placement.ts';
import type { BuildingRequest, BuildingType, PlacedFootprint, SavedBuilding, UpgradeState } from '../types/buildingTypes.ts';

/** The tiles that every building of a map covers. */
export async function findFootprints(
  database: Database,
  mapId: string,
  buildingTypes: BuildingType[],
): Promise<PlacedFootprint[]> {
  const buildings = await database.building.findMany({
    where: { city: { mapId } },
    select: { cityId: true, type: true, x: true, y: true, turn: true },
  });
  return buildings.flatMap(({ cityId, ...building }) => {
    const type = buildingTypes.find(({ id }) => id === building.type);
    // A type that is no longer in the rules is not drawn, so it does not take up land either.
    return type ? { cityId, type, ...getFootprint(type, building) } : [];
  });
}

export async function insertBuilding(
  database: Database,
  cityId: string,
  { type, x, y, turn }: BuildingRequest,
  createdAt: Date,
  finishedAt: Date,
): Promise<SavedBuilding> {
  return database.building.create({
    data: { cityId, type, x, y, turn, createdAt, finishedAt },
    select: { id: true, type: true, x: true, y: true, turn: true, createdAt: true, finishedAt: true },
  });
}

/** Adds a building that nobody has to build, like the center of a city. */
export async function insertFinishedBuilding(
  database: Database,
  cityId: string,
  { type, x, y, turn }: BuildingRequest,
): Promise<void> {
  await database.building.create({ data: { cityId, type, x, y, turn } });
}

/** The id of the type of a building, or `undefined` if the city does not have it. */
export async function findBuildingType(database: Database, cityId: string, id: string): Promise<string | undefined> {
  const found = await database.building.findFirst({ where: { id, cityId }, select: { type: true } });
  return found?.type;
}

export async function saveUpgrade(database: Database, id: string, upgrade: UpgradeState): Promise<void> {
  const { level, upgradeStartedAt, upgradeFinishedAt } = upgrade;
  await database.building.update({ where: { id }, data: { level, upgradeStartedAt, upgradeFinishedAt } });
}

export async function deleteBuilding(database: Database, id: string): Promise<void> {
  await database.building.delete({ where: { id } });
}
