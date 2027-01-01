import type { BuildingType } from '../../buildings/types/buildingTypes.ts';
import { GameFileError } from '../../shared/GameFileError.ts';
import { asObject, asString, asWholeNumber, readJson } from '../../shared/jsonFile.ts';
import type { CityRules } from '../types/cityTypes.ts';

export async function readCityRules(file: string, buildingTypes: BuildingType[]): Promise<CityRules> {
  const rules = asObject(await readJson(file), `${file}:`);
  const id = asString(rules.firstBuilding, `${file}: "firstBuilding"`);
  const firstBuilding = buildingTypes.find((type) => type.id === id);
  if (!firstBuilding) throw new GameFileError(`${file}: "firstBuilding" has the unknown building "${id}"`);
  const minGapBetweenBuildings = asWholeNumber(rules.minGapBetweenBuildings, `${file}: "minGapBetweenBuildings"`);
  return {
    firstBuilding,
    minDistanceBetweenCities: asWholeNumber(rules.minDistanceBetweenCities, `${file}: "minDistanceBetweenCities"`, 1),
    people: asWholeNumber(rules.people, `${file}: "people"`),
    minGapBetweenBuildings,
    // With a smaller number, no place would be good.
    maxGapBetweenBuildings: asWholeNumber(
      rules.maxGapBetweenBuildings,
      `${file}: "maxGapBetweenBuildings"`,
      minGapBetweenBuildings,
    ),
  };
}
