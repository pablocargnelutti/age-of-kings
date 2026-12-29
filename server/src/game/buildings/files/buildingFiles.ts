import { readAttributes, readModifiers } from '../../modifiers/files/modifierFiles.ts';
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
import type { BuildingLevel, BuildingType, Unlocks, Work } from '../types/buildingTypes.ts';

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
      tags: asIds(entry.tags ?? [], `${file}: "tags" of "${id}"`),
      levels: asList(entry.levels, `${file}: "levels" of "${id}"`).map((level, position) =>
        readLevel(level, `${file}: level ${position + 1} of "${id}"`),
      ),
      storage: asAmounts(entry.storage ?? {}, `${file}: "storage" of "${id}"`),
      attributes: readAttributes(entry.attributes ?? {}, `${file}: "attributes" of "${id}"`),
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

function readLevel(value: unknown, label: string): BuildingLevel {
  const entry = asObject(value, label);
  return {
    requires: asIds(entry.requires ?? [], `${label}, "requires",`),
    cost: asAmounts(entry.cost ?? {}, `${label}, "cost",`),
    buildSeconds: asWholeNumber(entry.buildSeconds, `${label}, "buildSeconds",`),
    modifiers: readModifiers(entry.modifiers ?? [], `${label}, "modifiers"`, { hasScope: true }),
    unlocks: readUnlocks(entry.unlocks ?? {}, `${label}, "unlocks",`),
  };
}

function readUnlocks(value: unknown, label: string): Unlocks {
  const { items = [], research = [], training = [] } = asObject(value, label);
  return {
    items: asIds(items, `${label} "items",`),
    research: asIds(research, `${label} "research",`),
    training: asIds(training, `${label} "training",`),
  };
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
