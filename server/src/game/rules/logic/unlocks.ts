import type { Unlocks } from '../../buildings/types/buildingTypes.ts';
import { GameFileError } from '../../shared/GameFileError.ts';
import type { GameRules } from '../types/ruleTypes.ts';

/**
 * Tells every item, research and training the level that its building needs, which only `buildings.json` says.
 * Fails if a level allows something that does not exist, that belongs to another building, or that another level allows too.
 */
export function applyUnlocks(rules: GameRules): GameRules {
  const { buildingTypes, itemTypes, researchTypes, trainingTypes } = rules;

  const places: Record<keyof Unlocks, Map<string, string>> = {
    items: new Map(itemTypes.map(({ id, madeAt }) => [id, madeAt])),
    research: new Map(researchTypes.map(({ id, studiedAt }) => [id, studiedAt])),
    training: new Map(trainingTypes.map(({ id, taughtAt }) => [id, taughtAt])),
  };
  const found: Record<keyof Unlocks, Map<string, number>> = { items: new Map(), research: new Map(), training: new Map() };
  for (const { id: building, levels } of buildingTypes) {
    levels.forEach(({ unlocks }, index) => {
      for (const kind of ['items', 'research', 'training'] as const) {
        for (const id of unlocks[kind]) {
          const label = `buildings.json: level ${index + 1} of "${building}" unlocks "${id}"`;
          const place = places[kind].get(id);
          if (place === undefined) throw new GameFileError(`${label}, which is not in ${kind}.json`);
          if (place !== building) throw new GameFileError(`${label}, but ${kind}.json says that its building is "${place}"`);
          if (found[kind].has(id)) throw new GameFileError(`${label}, which is already in level ${found[kind].get(id)}`);
          found[kind].set(id, index + 1);
        }
      }
    });
  }

  const addLevel = <T extends { id: string }>(types: T[], kind: keyof Unlocks) =>
    types.map((type) => ({ ...type, buildingLevel: found[kind].get(type.id) ?? 1 }));
  return {
    ...rules,
    itemTypes: addLevel(itemTypes, 'items'),
    researchTypes: addLevel(researchTypes, 'research'),
    trainingTypes: addLevel(trainingTypes, 'training'),
  };
}
