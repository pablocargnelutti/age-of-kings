import path from 'node:path';
import { Cities } from '../src/game/cities/Cities.ts';
import { readBuildingTypes, readCityRules, readResourceTypes } from '../src/game/cities/cityFiles.ts';
import type { CityRules } from '../src/game/cities/cityTypes.ts';
import type { GameMap } from '../src/game/map/GameMap.ts';

const rulesDirectory = path.join(import.meta.dirname, '../rules');

/** The cities of a map with the real rules of the game, except for `changes`. */
export async function loadCities(map: GameMap, changes: Partial<CityRules> = {}): Promise<Cities> {
  const buildingTypes = await readBuildingTypes(path.join(rulesDirectory, 'buildings.json'));
  const resources = await readResourceTypes(path.join(rulesDirectory, 'resources.json'));
  const rules = await readCityRules(path.join(rulesDirectory, 'cities.json'), buildingTypes);
  return new Cities(map, buildingTypes, resources, { ...rules, ...changes });
}
