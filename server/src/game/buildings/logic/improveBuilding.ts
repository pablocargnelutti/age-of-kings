import { improve, improveAmounts, improveAttributes, selectModifiers } from '../../modifiers/logic/modifiers.ts';
import type { TimedModifier } from '../../modifiers/types/modifierTypes.ts';
import type { BuildingType } from '../types/buildingTypes.ts';

/**
 * A type of building with everything that its city has gained until a moment. With `buildingId`, also with what
 * only that building has. It is the only place that applies modifiers to `rules/buildings.json`.
 */
export function improveBuilding(type: BuildingType, modifiers: TimedModifier[], at: Date, buildingId?: string): BuildingType {
  const active = selectModifiers(modifiers, { building: type.id, buildingId, tags: type.tags }, at);
  if (active.length === 0) return type;

  const improved: BuildingType = {
    ...type,
    levels: type.levels.map((level) => ({
      ...level,
      buildSeconds: Math.round(improve(level.buildSeconds, active, 'buildTime')),
      cost: improveAmounts(level.cost, active, 'buildCost'),
    })),
    storage: improveAmounts(type.storage, active, 'storage'),
    attributes: improveAttributes(type.attributes, active),
  };
  if (type.work) {
    const { produces, maxWorkers, perMinuteWithOneWorker } = type.work;
    improved.work = {
      ...type.work,
      maxWorkers: Math.round(improve(maxWorkers, active, 'maxWorkers')),
      perMinuteWithOneWorker: improve(perMinuteWithOneWorker, active, 'production', { resource: produces }),
    };
  }
  return improved;
}
