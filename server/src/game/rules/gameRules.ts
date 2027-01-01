import path from 'node:path';
import { readBuildingTypes } from '../buildings/files/buildingFiles.ts';
import { readCityRules } from '../cities/files/cityFiles.ts';
import { readItemTypes } from '../items/files/itemFiles.ts';
import { readAttributeTypes } from '../modifiers/files/modifierFiles.ts';
import { readNames, readSkillRules } from '../people/files/skillFiles.ts';
import { readResearchTypes } from '../research/files/researchFiles.ts';
import { readResourceTypes } from '../resources/files/resourceFiles.ts';
import { readTrainingTypes } from '../training/files/trainingFiles.ts';
import { checkBuildings } from './logic/checkBuildings.ts';
import { checkItems } from './logic/checkItems.ts';
import { checkModifiers } from './logic/checkModifiers.ts';
import { checkResearch } from './logic/checkResearch.ts';
import { checkSkills } from './logic/checkSkills.ts';
import { checkStarts } from './logic/checkStarts.ts';
import { checkTraining } from './logic/checkTraining.ts';
import { applyUnlocks } from './logic/unlocks.ts';
import type { GameRules, World } from './types/ruleTypes.ts';

/** Reads every file of the rules. Each one is right on its own, but `checkGameRules` has to look at them together. */
export async function readGameRules(directory: string): Promise<GameRules> {
  const buildingTypes = await readBuildingTypes(path.join(directory, 'buildings.json'));
  return applyUnlocks({
    buildingTypes,
    resources: await readResourceTypes(path.join(directory, 'resources.json')),
    researchTypes: await readResearchTypes(path.join(directory, 'research.json')),
    itemTypes: await readItemTypes(path.join(directory, 'items.json')),
    cities: await readCityRules(path.join(directory, 'cities.json'), buildingTypes),
    skills: await readSkillRules(path.join(directory, 'skills.json')),
    trainingTypes: await readTrainingTypes(path.join(directory, 'training.json')),
    attributeTypes: await readAttributeTypes(path.join(directory, 'attributes.json')),
    names: await readNames(path.join(directory, 'names.json')),
  });
}

/**
 * Fails if a building, a research, an item or a training names something unknown, if one of them can never be reached,
 * or if the first building does not fit in a start of the map.
 */
export function checkGameRules({ map, rules }: World): void {
  const { buildingTypes, resources, researchTypes, itemTypes, cities } = rules;
  checkBuildings(map, buildingTypes, resources);
  checkResearch(researchTypes, buildingTypes, resources, cities.firstBuilding);
  checkItems(itemTypes, buildingTypes, resources, researchTypes);
  checkSkills(rules);
  checkTraining(rules);
  checkModifiers(rules);
  checkStarts(map, cities.firstBuilding);
}
