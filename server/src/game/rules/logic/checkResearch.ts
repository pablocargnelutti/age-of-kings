import type { BuildingType } from '../../buildings/types/buildingTypes.ts';
import type { ResearchType } from '../../research/types/researchTypes.ts';
import type { ResourceType } from '../../resources/types/resourceTypes.ts';
import { GameFileError } from '../../shared/GameFileError.ts';

/** Fails if research or buildings name something that does not exist, or if they need each other in a circle. */
export function checkResearch(
  researchTypes: ResearchType[],
  buildingTypes: BuildingType[],
  resources: ResourceType[],
  firstBuilding: BuildingType,
): void {
  const has = (things: { id: string }[], id: string) => things.some((thing) => thing.id === id);

  for (const { id, levels } of buildingTypes) {
    const all = levels.flatMap(({ requires }) => requires);
    const unknown = all.find((research) => !has(researchTypes, research));
    if (unknown) throw new GameFileError(`buildings.json: "requires" of "${id}" has the unknown research "${unknown}"`);
  }
  for (const { id, studiedAt, cost } of researchTypes) {
    if (!has(buildingTypes, studiedAt)) {
      throw new GameFileError(`research.json: "studiedAt" of "${id}" has the unknown building "${studiedAt}"`);
    }
    const unknown = Object.keys(cost).find((resource) => !has(resources, resource));
    if (unknown) {
      throw new GameFileError(`research.json: "${id}" has the resource "${unknown}", which is not in resources.json`);
    }
  }

  // Plays the tree from the beginning. What is left at the end can never be reached.
  const studied = new Set<string>();
  const isOpen = ({ requires }: { requires: string[] }) => requires.every((research) => studied.has(research));
  /** The first building is given, so what its first level needs does not matter. */
  const canReach = ({ id, levels }: BuildingType, level: number) =>
    levels.slice(id === firstBuilding.id ? 1 : 0, level).every(isOpen);
  for (let before = -1; before < studied.size; ) {
    before = studied.size;
    for (const research of researchTypes) {
      const place = buildingTypes.find(({ id }) => id === research.studiedAt)!;
      if (isOpen(research) && canReach(place, research.buildingLevel)) studied.add(research.id);
    }
  }
  const stuck = researchTypes.filter(({ id }) => !studied.has(id)).map(({ id }) => `"${id}"`);
  if (stuck.length > 0) {
    throw new GameFileError(
      `research.json: ${stuck.join(', ')} can never be studied. Look for research, or a level of the building where it is studied, that needs itself`,
    );
  }
}
