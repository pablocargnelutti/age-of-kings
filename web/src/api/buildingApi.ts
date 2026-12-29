import type { Building as BuildingAnswer, BuildingRequest } from '../../../server/src/game/buildings/types/buildingTypes.ts';
import type { CityEconomy as EconomyAnswer } from '../../../server/src/game/cities/types/cityTypes.ts';
import { type CityEconomy, readEconomy } from './economyApi.ts';
import { requestAsPlayer } from './http.ts';

export type {
  BuildingLevel,
  BuildingRequest,
  BuildingSpot,
  BuildingType,
  GapRules,
  SpotProblem,
} from '../../../server/src/game/buildings/types/buildingTypes.ts';

export interface Building extends BuildingRequest {
  id: string;
  /** What its whole construction takes, or took. */
  buildSeconds: number;
  /** When its construction ends, in milliseconds of `Date.now()` in this browser. */
  finishesAt: number;
}

/** Starts a building in the city of the player. */
export async function build({ type, x, y, turn }: BuildingRequest): Promise<Building> {
  const answer = await requestAsPlayer<BuildingAnswer>('/api/cities/mine/buildings', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type, x, y, turn }),
  });
  return readBuilding(answer);
}

/** Removes a building of the player, or cancels its construction. */
export async function demolish(buildingId: string): Promise<void> {
  await requestAsPlayer(`/api/cities/mine/buildings/${buildingId}`, { method: 'DELETE' });
}

/** Starts to give a building of the player its next level. */
export async function upgradeBuilding(buildingId: string): Promise<CityEconomy> {
  const url = `/api/cities/mine/buildings/${buildingId}/upgrade`;
  return readEconomy(await requestAsPlayer<EconomyAnswer>(url, { method: 'POST' }));
}

export async function cancelUpgrade(buildingId: string): Promise<CityEconomy> {
  const url = `/api/cities/mine/buildings/${buildingId}/upgrade`;
  return readEconomy(await requestAsPlayer<EconomyAnswer>(url, { method: 'DELETE' }));
}

/** Changes the seconds left for the moment when it ends. */
export function readBuilding({ secondsLeft, ...building }: BuildingAnswer): Building {
  return { ...building, finishesAt: Date.now() + secondsLeft * 1000 };
}
