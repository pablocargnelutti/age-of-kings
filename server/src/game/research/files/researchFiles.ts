import { GameFileError } from '../../shared/GameFileError.ts';
import { asAmounts, asIds, asList, asObject, asString, asWholeNumber, assertUniqueIds, readJson } from '../../shared/jsonFile.ts';
import type { ResearchEffect, ResearchType } from '../types/researchTypes.ts';

export async function readResearchTypes(file: string): Promise<ResearchType[]> {
  const types = asList(await readJson(file), `${file}:`).map((item, index): ResearchType => {
    const entry = asObject(item, `${file}: entry ${index}`);
    const id = asString(entry.id, `${file}: "id" of entry ${index}`);
    const label = (property: string) => `${file}: "${property}" of "${id}"`;
    const type: ResearchType = {
      id,
      name: asString(entry.name, label('name')),
      studiedAt: asString(entry.studiedAt, label('studiedAt')),
      requires: asIds(entry.requires ?? [], label('requires')),
      cost: asAmounts(entry.cost ?? {}, label('cost')),
      researchSeconds: asWholeNumber(entry.researchSeconds, label('researchSeconds')),
      researchers: asWholeNumber(entry.researchers ?? 0, label('researchers')),
      effects: readEffects(entry.effects ?? [], label('effects')),
    };
    if (entry.description !== undefined) type.description = asString(entry.description, label('description'));
    if (entry.skill !== undefined) type.skill = asString(entry.skill, label('skill'));
    if (entry.icon !== undefined) type.icon = asString(entry.icon, label('icon'));
    return type;
  });
  assertUniqueIds(types, file);
  for (const { id, requires } of types) {
    const unknown = requires.find((required) => !types.some((type) => type.id === required));
    if (unknown) throw new GameFileError(`${file}: "requires" of "${id}" has the unknown research "${unknown}"`);
  }
  return types;
}

function readEffects(value: unknown, label: string): ResearchEffect[] {
  if (!Array.isArray(value)) throw new GameFileError(`${label} must be a list`);
  return value.map((item: unknown): ResearchEffect => {
    const entry = asObject(item, `${label}: each one`);
    const building =
      entry.building === undefined ? {} : { building: asString(entry.building, `${label}, "building",`) };
    const readPercent = () => asWholeNumber(entry.percent, `${label}, "percent",`, -100);
    switch (entry.type) {
      case 'production':
      case 'storage':
      case 'cost': {
        const resource =
          entry.resource === undefined ? {} : { resource: asString(entry.resource, `${label}, "resource",`) };
        return { type: entry.type, ...building, ...resource, percent: readPercent() };
      }
      case 'buildTime':
        return { type: 'buildTime', ...building, percent: readPercent() };
      case 'maxWorkers':
        return { type: 'maxWorkers', ...building, amount: asWholeNumber(entry.amount, `${label}, "amount",`, 1) };
      default:
        throw new GameFileError(
          `${label}, "type", must be "production", "storage", "cost", "buildTime" or "maxWorkers"`,
        );
    }
  });
}
