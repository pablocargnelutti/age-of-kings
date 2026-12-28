import type { BuildingType } from '../../buildings/types/buildingTypes.ts';
import type { ItemType } from '../../items/types/itemTypes.ts';
import type { ResearchType } from '../../research/types/researchTypes.ts';
import type { ResourceType } from '../../resources/types/resourceTypes.ts';
import { GameFileError } from '../../shared/GameFileError.ts';

/** Fails if an item names a building, a resource or a research that does not exist. */
export function checkItems(
  itemTypes: ItemType[],
  buildingTypes: BuildingType[],
  resources: ResourceType[],
  researchTypes: ResearchType[],
): void {
  const has = (things: { id: string }[], id: string) => things.some((thing) => thing.id === id);
  for (const { id, madeAt, cost, requires } of itemTypes) {
    if (!has(buildingTypes, madeAt)) {
      throw new GameFileError(`items.json: "madeAt" of "${id}" has the unknown building "${madeAt}"`);
    }
    const resource = Object.keys(cost).find((other) => !has(resources, other));
    if (resource) {
      throw new GameFileError(`items.json: "cost" of "${id}" has the resource "${resource}", which is not in resources.json`);
    }
    const research = requires.find((other) => !has(researchTypes, other));
    if (research) throw new GameFileError(`items.json: "requires" of "${id}" has the unknown research "${research}"`);
  }
}
