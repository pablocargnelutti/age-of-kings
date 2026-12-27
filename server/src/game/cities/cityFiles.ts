import { GameFileError } from '../files/GameFileError.ts';
import { asBoolean, asList, asObject, asPositiveNumber, asString, asWholeNumber, readJson } from '../files/jsonFile.ts';
import type { Amounts, BuildingType, CityRules, ResourceType, Work } from './cityTypes.ts';

export async function readBuildingTypes(file: string): Promise<BuildingType[]> {
  const types = asList(await readJson(file), `${file}:`).map((item, index): BuildingType => {
    const entry = asObject(item, `${file}: entry ${index}`);
    const id = asString(entry.id, `${file}: "id" of entry ${index}`);
    const size = asObject(entry.size, `${file}: "size" of "${id}"`);
    const terrains = asList(entry.terrains, `${file}: "terrains" of "${id}"`);
    const type: BuildingType = {
      id,
      name: asString(entry.name, `${file}: "name" of "${id}"`),
      model: asString(entry.model, `${file}: "model" of "${id}"`),
      buildable: asBoolean(entry.buildable, `${file}: "buildable" of "${id}"`),
      size: {
        x: asWholeNumber(size.x, `${file}: "size.x" of "${id}"`, 1),
        y: asWholeNumber(size.y, `${file}: "size.y" of "${id}"`, 1),
      },
      terrains: terrains.map((terrain) => asString(terrain, `${file}: "terrains" of "${id}"`)),
      buildSeconds: asWholeNumber(entry.buildSeconds, `${file}: "buildSeconds" of "${id}"`),
      cost: readAmounts(entry.cost ?? {}, `${file}: "cost" of "${id}"`),
      storage: readAmounts(entry.storage ?? {}, `${file}: "storage" of "${id}"`),
    };
    if (entry.work !== undefined) type.work = readWork(entry.work, `${file}: "work" of "${id}"`);
    if (entry.maxDistanceFromCenter !== undefined) {
      const label = `${file}: "maxDistanceFromCenter" of "${id}"`;
      type.maxDistanceFromCenter = asWholeNumber(entry.maxDistanceFromCenter, label, 1);
    }
    return type;
  });
  assertUniqueIds(types, file);
  return types;
}

export async function readResourceTypes(file: string): Promise<ResourceType[]> {
  const resources = asList(await readJson(file), `${file}:`).map((item, index): ResourceType => {
    const entry = asObject(item, `${file}: entry ${index}`);
    const id = asString(entry.id, `${file}: "id" of entry ${index}`);
    const resource: ResourceType = {
      id,
      name: asString(entry.name, `${file}: "name" of "${id}"`),
      startingAmount: asWholeNumber(entry.startingAmount, `${file}: "startingAmount" of "${id}"`),
    };
    if (entry.icon !== undefined) resource.icon = asString(entry.icon, `${file}: "icon" of "${id}"`);
    return resource;
  });
  assertUniqueIds(resources, file);
  return resources;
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

function assertUniqueIds(things: { id: string }[], file: string): void {
  things.forEach(({ id }, index) => {
    if (things.findIndex((other) => other.id === id) !== index) throw new GameFileError(`${file}: "${id}" is repeated`);
  });
}

function readAmounts(value: unknown, label: string): Amounts {
  const entries = Object.entries(asObject(value, label));
  return Object.fromEntries(entries.map(([resource, amount]) => [resource, asWholeNumber(amount, `${label}, "${resource}",`)]));
}

function readWork(value: unknown, label: string): Work {
  const entry = asObject(value, label);
  const work: Work = {
    produces: asString(entry.produces, `${label}, "produces",`),
    maxWorkers: asWholeNumber(entry.maxWorkers, `${label}, "maxWorkers",`, 1),
    perMinuteWithOneWorker: asPositiveNumber(entry.perMinuteWithOneWorker, `${label}, "perMinuteWithOneWorker",`),
    workerExponent: asPositiveNumber(entry.workerExponent, `${label}, "workerExponent",`),
  };
  if (entry.gathers !== undefined) {
    const gathers = asObject(entry.gathers, `${label}, "gathers",`);
    work.gathers = {
      mapResource: asString(gathers.mapResource, `${label}, "mapResource",`),
      reach: asWholeNumber(gathers.reach, `${label}, "reach",`, 1),
    };
  }
  return work;
}
