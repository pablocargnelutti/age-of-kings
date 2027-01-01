import { asAmounts, asIds, asList, asObject, asString, asWholeNumber, assertUniqueIds, readJson } from '../../shared/jsonFile.ts';
import type { TrainingType } from '../types/trainingTypes.ts';

export async function readTrainingTypes(file: string): Promise<TrainingType[]> {
  const types = asList(await readJson(file), `${file}:`).map((item, index): TrainingType => {
    const entry = asObject(item, `${file}: entry ${index}`);
    const id = asString(entry.id, `${file}: "id" of entry ${index}`);
    const label = (property: string) => `${file}: "${property}" of "${id}"`;
    const fromLevel = asWholeNumber(entry.fromLevel ?? 1, label('fromLevel'), 1);
    const type: TrainingType = {
      id,
      name: asString(entry.name, label('name')),
      skill: asString(entry.skill, label('skill')),
      fromLevel,
      // With a smaller number, nobody would learn anything.
      toLevel: asWholeNumber(entry.toLevel, label('toLevel'), fromLevel + 1),
      taughtAt: asString(entry.taughtAt, label('taughtAt')),
      buildingLevel: asWholeNumber(entry.buildingLevel ?? 1, label('buildingLevel'), 1),
      requires: asIds(entry.requires ?? [], label('requires')),
      cost: asAmounts(entry.cost ?? {}, label('cost')),
      trainingSeconds: asWholeNumber(entry.trainingSeconds, label('trainingSeconds'), 1),
      places: asWholeNumber(entry.places, label('places'), 1),
    };
    if (entry.description !== undefined) type.description = asString(entry.description, label('description'));
    return type;
  });
  assertUniqueIds(types, file);
  return types;
}
