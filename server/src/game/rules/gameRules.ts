import path from 'node:path';
import { readBuildingTypes } from '../buildings/files/buildingFiles.ts';
import { readCityRules } from '../cities/files/cityFiles.ts';
import { readResearchTypes } from '../research/files/researchFiles.ts';
import { readResourceTypes } from '../resources/files/resourceFiles.ts';
import { checkBuildings } from './logic/checkBuildings.ts';
import { checkResearch } from './logic/checkResearch.ts';
import { checkStarts } from './logic/checkStarts.ts';
import type { GameRules, World } from './types/ruleTypes.ts';

/** Reads every file of the rules. Each one is right on its own, but `checkGameRules` has to look at them together. */
export async function readGameRules(directory: string): Promise<GameRules> {
  const buildingTypes = await readBuildingTypes(path.join(directory, 'buildings.json'));
  return {
    buildingTypes,
    resources: await readResourceTypes(path.join(directory, 'resources.json')),
    researchTypes: await readResearchTypes(path.join(directory, 'research.json')),
    cities: await readCityRules(path.join(directory, 'cities.json'), buildingTypes),
  };
}

/**
 * Fails if a building or a research names something unknown, if one of them can never be reached,
 * or if the first building does not fit in a start of the map.
 */
export function checkGameRules({ map, rules }: World): void {
  const { buildingTypes, resources, researchTypes, cities } = rules;
  checkBuildings(map, buildingTypes, resources);
  checkResearch(researchTypes, buildingTypes, resources, cities.firstBuilding);
  checkStarts(map, cities.firstBuilding);
}
