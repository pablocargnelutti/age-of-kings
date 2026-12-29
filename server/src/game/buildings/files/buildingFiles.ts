import { GameFileError } from '../../shared/GameFileError.ts';
import {
  asAmounts,
  asBoolean,
  asIds,
  asList,
  asObject,
  asPositiveNumber,
  assertUniqueIds,
  asString,
  asWholeNumber,
  readJson,
} from '../../shared/jsonFile.ts';
import type { BuildingType, Upgrade, Work } from '../types/buildingTypes.ts';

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
      requires: asIds(entry.requires ?? [], `${file}: "requires" of "${id}"`),
      cost: asAmounts(entry.cost ?? {}, `${file}: "cost" of "${id}"`),
      storage: asAmounts(entry.storage ?? {}, `${file}: "storage" of "${id}"`),
      upgrades: readUpgrades(entry.upgrades ?? [], `${file}: "upgrades" of "${id}"`),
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

function readUpgrades(value: unknown, label: string): Upgrade[] {
  if (!Array.isArray(value)) throw new GameFileError(`${label} must be a list`);
  return value.map((item: unknown): Upgrade => {
    const entry = asObject(item, `${label}: each one`);
    return {
      requires: asIds(entry.requires ?? [], `${label}, "requires",`),
      cost: asAmounts(entry.cost ?? {}, `${label}, "cost",`),
      buildSeconds: asWholeNumber(entry.buildSeconds, `${label}, "buildSeconds",`),
    };
  });
}

function readWork(value: unknown, label: string): Work {
  const entry = asObject(value, label);
  const work: Work = {
    produces: asString(entry.produces, `${label}, "produces",`),
    maxWorkers: asWholeNumber(entry.maxWorkers, `${label}, "maxWorkers",`, 1),
    perMinuteWithOneWorker: asPositiveNumber(entry.perMinuteWithOneWorker, `${label}, "perMinuteWithOneWorker",`),
    workerExponent: asPositiveNumber(entry.workerExponent, `${label}, "workerExponent",`),
  };
  if (entry.skill !== undefined) work.skill = asString(entry.skill, `${label}, "skill",`);
  if (entry.gathers !== undefined) {
    const gathers = asObject(entry.gathers, `${label}, "gathers",`);
    work.gathers = {
      mapResource: asString(gathers.mapResource, `${label}, "mapResource",`),
      reach: asWholeNumber(gathers.reach, `${label}, "reach",`, 1),
    };
  }
  return work;
}
