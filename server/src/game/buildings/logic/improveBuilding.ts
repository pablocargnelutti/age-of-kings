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
  const changeSeconds = (seconds: number) => Math.round(seconds * measureFactor(active, 'buildTime'));
  const improved: BuildingType = {
    ...type,
    buildSeconds: changeSeconds(type.buildSeconds),
    cost: change(type.cost, 'cost'),
    upgrades: type.upgrades.map((upgrade) => ({
      ...upgrade,
      buildSeconds: changeSeconds(upgrade.buildSeconds),
      cost: change(upgrade.cost, 'cost'),
    })),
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
