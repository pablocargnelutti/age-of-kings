import { asList, asObject, assertUniqueIds, asString, asWholeNumber, readJson } from '../../shared/jsonFile.ts';
import type { ResourceType } from '../types/resourceTypes.ts';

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
