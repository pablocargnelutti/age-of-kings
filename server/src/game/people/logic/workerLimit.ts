import type { BuildingType, Footprint } from '../../buildings/types/buildingTypes.ts';
import type { GameMap } from '../../map/GameMap.ts';

/** How many people a building admits. One that gathers from the map needs one tile of its resource for each. */
export function findWorkerLimit(map: GameMap, { work, terrains }: BuildingType, building: Footprint): number {
  if (!work) return 0;
  if (!work.gathers) return work.maxWorkers;
  const { mapResource, reach } = work.gathers;
  let found = 0;
  for (let y = building.y - reach; y < building.y + building.height + reach; y++) {
    for (let x = building.x - reach; x < building.x + building.width + reach; x++) {
      const tile = map.getTile(x, y);
      // What grows on other terrains, such as the mountains, is out of reach, and it is not drawn either.
      if (tile?.resource.id === mapResource && terrains.includes(tile.terrain.id)) found++;
    }
  }
  return Math.min(work.maxWorkers, found);
}
