import { GameFileError } from '../files/GameFileError.ts';
import { asBoolean, asList, asObject, asString, asWholeNumber, readJson } from '../files/jsonFile.ts';
import type { BuildingType, CityRules } from './cityTypes.ts';

export async function readBuildingTypes(file: string): Promise<BuildingType[]> {
  const types = asList(await readJson(file), `${file}:`).map((item, index): BuildingType => {
    const entry = asObject(item, `${file}: entry ${index}`);
    const id = asString(entry.id, `${file}: "id" of entry ${index}`);
    const size = asObject(entry.size, `${file}: "size" of "${id}"`);
    const terrains = asList(entry.terrains, `${file}: "terrains" of "${id}"`);
    return {
      id,
      buildable: asBoolean(entry.buildable, `${file}: "buildable" of "${id}"`),
      size: {
        x: asWholeNumber(size.x, `${file}: "size.x" of "${id}"`, 1),
        y: asWholeNumber(size.y, `${file}: "size.y" of "${id}"`, 1),
      },
      terrains: terrains.map((terrain) => asString(terrain, `${file}: "terrains" of "${id}"`)),
      buildSeconds: asWholeNumber(entry.buildSeconds, `${file}: "buildSeconds" of "${id}"`),
    };
  });
  types.forEach(({ id }, index) => {
    if (types.findIndex((type) => type.id === id) !== index) throw new GameFileError(`${file}: "${id}" is repeated`);
  });
  return types;
}

export async function readCityRules(file: string, buildingTypes: BuildingType[]): Promise<CityRules> {
  const rules = asObject(await readJson(file), `${file}:`);
  const id = asString(rules.firstBuilding, `${file}: "firstBuilding"`);
  const firstBuilding = buildingTypes.find((type) => type.id === id);
  if (!firstBuilding) throw new GameFileError(`${file}: "firstBuilding" has the unknown building "${id}"`);
  const minGapBetweenBuildings = asWholeNumber(rules.minGapBetweenBuildings, `${file}: "minGapBetweenBuildings"`);
  return {
    firstBuilding,
    minDistanceBetweenCities: asWholeNumber(rules.minDistanceBetweenCities, `${file}: "minDistanceBetweenCities"`, 1),
    minGapBetweenBuildings,
    // With a smaller number, no place would be good.
    maxGapBetweenBuildings: asWholeNumber(
      rules.maxGapBetweenBuildings,
      `${file}: "maxGapBetweenBuildings"`,
      minGapBetweenBuildings,
    ),
  };
}
