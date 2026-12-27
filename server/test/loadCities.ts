import path from 'node:path';
import { Cities } from '../src/game/cities/Cities.ts';
import { readBuildingTypes, readCityRules, readResourceTypes } from '../src/game/cities/cityFiles.ts';
import type { CityRules } from '../src/game/cities/cityTypes.ts';
import type { GameMap } from '../src/game/map/GameMap.ts';
import { readResearchTypes } from '../src/game/research/researchFiles.ts';

/** The tests have their own rules, so that anyone can change the ones of the game. */
const testRules = path.join(import.meta.dirname, 'rules');

/** The cities of a map with the rules of a folder, except for `changes`. */
export async function loadCities(
  map: GameMap,
  changes: Partial<CityRules> = {},
  rulesDirectory = testRules,
): Promise<Cities> {
  const buildingTypes = await readBuildingTypes(path.join(rulesDirectory, 'buildings.json'));
  const resources = await readResourceTypes(path.join(rulesDirectory, 'resources.json'));
  const rules = await readCityRules(path.join(rulesDirectory, 'cities.json'), buildingTypes);
  const researchTypes = await readResearchTypes(path.join(rulesDirectory, 'research.json'));
  return new Cities(map, buildingTypes, resources, { ...rules, ...changes }, researchTypes);
}
