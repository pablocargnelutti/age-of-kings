import type { Building } from '../../api/buildingApi.ts';
import type { CitiesSummary } from '../../api/cityApi.ts';
import type { CityEconomy } from '../../api/economyApi.ts';
import { nameBuilding, nameOf } from '../shared/names.ts';

/** Something that takes time in the city of the player. */
export interface Activity {
  key: string;
  kind: 'building' | 'research' | 'craft' | 'training';
  text: string;
  /** Where it happens. */
  buildingId: string;
  /** In milliseconds of `Date.now()`. */
  finishesAt: number;
  totalSeconds: number;
}

type Names = Pick<CitiesSummary, 'buildingTypes' | 'researchTypes' | 'itemTypes' | 'trainingTypes'>;

/** Everything that is going on, what ends first before the rest. `buildings` are the ones of the player. */
export function findActivities(
  { buildings: finished, studyPlaces, craftPlaces, people }: CityEconomy,
  buildings: Building[],
  world: Names,
  now: number,
): Activity[] {
  const activities: Activity[] = [];
  for (const { id, type, finishesAt, buildSeconds } of buildings) {
    const text = nameOf(world.buildingTypes, type);
    activities.push({ key: `build ${id}`, kind: 'building', text, buildingId: id, finishesAt, totalSeconds: buildSeconds });
  }
  for (const { buildingId, level, upgrade } of finished) {
    if (!upgrade) continue;
    const text = `${nameBuilding(finished, world.buildingTypes, buildingId)} to level ${level + 1}`;
    activities.push({ key: `upgrade ${buildingId}`, kind: 'building', text, buildingId, ...upgrade });
  }
  for (const { buildingId, current } of studyPlaces) {
    if (!current) continue;
    const { research, finishesAt, totalSeconds } = current;
    const text = nameOf(world.researchTypes, research);
    activities.push({ key: `research ${buildingId}`, kind: 'research', text, buildingId, finishesAt, totalSeconds });
  }
  for (const { buildingId, current } of craftPlaces) {
    if (!current) continue;
    const { item, made, amount, finishesAt, secondsEach } = current;
    const text = `${nameOf(world.itemTypes, item)}, ${made} of ${amount}`;
    activities.push({ key: `craft ${buildingId}`, kind: 'craft', text, buildingId, finishesAt, totalSeconds: amount * secondsEach });
  }
  for (const { id, name, task } of people) {
    if (task?.kind !== 'training' || task.finishesAt === undefined || task.totalSeconds === null) continue;
    const text = `${name}: ${nameOf(world.trainingTypes, task.training ?? '')}`;
    const { buildingId, finishesAt, totalSeconds } = task;
    activities.push({ key: `train ${id}`, kind: 'training', text, buildingId, finishesAt, totalSeconds });
  }
  return activities.filter(({ finishesAt }) => finishesAt > now).toSorted((a, b) => a.finishesAt - b.finishesAt);
}
