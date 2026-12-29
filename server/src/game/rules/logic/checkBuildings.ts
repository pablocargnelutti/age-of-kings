import type { BuildingType } from '../../buildings/types/buildingTypes.ts';
import type { GameMap } from '../../map/GameMap.ts';
import type { ResourceType } from '../../resources/types/resourceTypes.ts';
import { GameFileError } from '../../shared/GameFileError.ts';

/** Fails if a building names a terrain or a resource that does not exist. */
export function checkBuildings(map: GameMap, buildingTypes: BuildingType[], resources: ResourceType[]): void {
  const summary = map.getSummary();
  const terrainIds = summary.terrains.map(({ id }) => id);
  for (const { id, terrains } of buildingTypes) {
    const unknown = terrains.find((terrain) => !terrainIds.includes(terrain));
    if (unknown) throw new GameFileError(`buildings.json: "terrains" of "${id}" has the unknown terrain "${unknown}"`);
  }

  const stockIds = resources.map(({ id }) => id);
  const mapIds = summary.resources.map(({ id }) => id);
  for (const { id, cost, storage, work, upgrades } of buildingTypes) {
    const costs = [cost, ...upgrades.map((upgrade) => upgrade.cost)].flatMap((amounts) => Object.keys(amounts));
    const used = [...costs, ...Object.keys(storage), ...(work ? [work.produces] : [])];
    const unknown = used.find((resource) => !stockIds.includes(resource));
    if (unknown) {
      throw new GameFileError(`buildings.json: "${id}" has the resource "${unknown}", which is not in resources.json`);
    }
    const gathered = work?.gathers?.mapResource;
    if (gathered !== undefined && !mapIds.includes(gathered)) {
      throw new GameFileError(`buildings.json: "mapResource" of "${id}" has the unknown resource "${gathered}"`);
    }
  }
}
