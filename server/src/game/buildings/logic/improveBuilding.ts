import { addAmounts, measureFactor } from '../../research/logic/effects.ts';
import type { TimedEffect } from '../../research/types/researchTypes.ts';
import type { Amounts } from '../../resources/types/resourceTypes.ts';
import type { BuildingType } from '../types/buildingTypes.ts';

/**
 * A type of building with everything that its player has gained until a moment.
 * It is the only place that applies the effects of research to `rules/buildings.json`.
 */
export function improveBuilding(type: BuildingType, effects: TimedEffect[], at: Date): BuildingType {
  const active = effects.flatMap(({ effect, since }) => {
    const isForThis = effect.building === undefined || effect.building === type.id;
    return since <= at && isForThis ? effect : [];
  });
  if (active.length === 0) return type;

  const change = (amounts: Amounts, kind: 'cost' | 'storage'): Amounts =>
    Object.fromEntries(
      Object.entries(amounts).map(([resource, amount]) => [
        resource,
        Math.round(amount * measureFactor(active, kind, resource)),
      ]),
    );
  const improved: BuildingType = {
    ...type,
    buildSeconds: Math.round(type.buildSeconds * measureFactor(active, 'buildTime')),
    cost: change(type.cost, 'cost'),
    storage: change(type.storage, 'storage'),
  };
  if (type.work) {
    const { produces, maxWorkers, perMinuteWithOneWorker } = type.work;
    improved.work = {
      ...type.work,
      maxWorkers: maxWorkers + addAmounts(active, 'maxWorkers'),
      perMinuteWithOneWorker: perMinuteWithOneWorker * measureFactor(active, 'production', produces),
    };
  }
  return improved;
}
