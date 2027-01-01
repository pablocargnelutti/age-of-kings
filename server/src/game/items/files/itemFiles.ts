import { readAttributes, readModifiers } from '../../modifiers/files/modifierFiles.ts';
import { asAmounts, asIds, asList, asObject, asString, asWholeNumber, assertUniqueIds, readJson } from '../../shared/jsonFile.ts';
import type { ItemType } from '../types/itemTypes.ts';

export async function readItemTypes(file: string): Promise<ItemType[]> {
  const types = asList(await readJson(file), `${file}:`).map((item, index): ItemType => {
    const entry = asObject(item, `${file}: entry ${index}`);
    const id = asString(entry.id, `${file}: "id" of entry ${index}`);
    const label = (property: string) => `${file}: "${property}" of "${id}"`;
    const type: ItemType = {
      id,
      name: asString(entry.name, label('name')),
      madeAt: asString(entry.madeAt, label('madeAt')),
      requires: asIds(entry.requires ?? [], label('requires')),
      cost: asAmounts(entry.cost ?? {}, label('cost')),
      craftSeconds: asWholeNumber(entry.craftSeconds, label('craftSeconds'), 1),
      crafters: asWholeNumber(entry.crafters ?? 0, label('crafters')),
      tags: asIds(entry.tags ?? [], label('tags')),
      attributes: readAttributes(entry.attributes ?? {}, label('attributes')),
      modifiers: readModifiers(entry.modifiers ?? [], label('modifiers')),
      buildingLevel: 1,
    };
    if (entry.description !== undefined) type.description = asString(entry.description, label('description'));
    if (entry.skill !== undefined) type.skill = asString(entry.skill, label('skill'));
    if (entry.model !== undefined) type.model = asString(entry.model, label('model'));
    return type;
  });
  assertUniqueIds(types, file);
  return types;
}
