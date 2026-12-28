import { improveBuilding } from '../../buildings/logic/improveBuilding.ts';
import type { CityState } from '../../cities/types/cityState.ts';
import { findOrder } from '../../items/logic/orders.ts';
import { findStudy } from '../../research/logic/studies.ts';
import { measureProduction } from '../../resources/logic/production.ts';
import type { GameRules } from '../../rules/types/ruleTypes.ts';
import type { Workplace } from '../types/peopleTypes.ts';

/** The people of a city who neither work, nor study, nor make items. */
export function countFreePeople(city: CityState, { cities, researchTypes, itemTypes }: GameRules, now: Date): number {
  let busy = 0;
  for (const { id, workers } of city.buildings) {
    const study = findStudy(city.research, id, now);
    const researchers = researchTypes.find((type) => type.id === study?.research)?.researchers ?? 0;
    const order = findOrder(city.orders, id, now);
    const crafters = itemTypes.find((type) => type.id === order?.item)?.crafters ?? 0;
    busy += workers + researchers + crafters;
  }
  return Math.max(0, cities.people - busy);
}

/** The finished buildings of a city where people can work. */
export function describeWorkplaces({ buildings, effects }: CityState, now: Date): Workplace[] {
  return buildings.flatMap(({ id, type, workers, workerLimit, finishedAt }) => {
    const { work } = improveBuilding(type, effects, now);
    if (!work || finishedAt > now) return [];
    const perMinute = measureProduction(work, workers);
    return [{ buildingId: id, produces: work.produces, workers, maxWorkers: workerLimit, perMinute }];
  });
}
