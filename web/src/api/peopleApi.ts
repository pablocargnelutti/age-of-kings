import type { CityEconomy as EconomyAnswer } from '../../../server/src/game/cities/types/cityTypes.ts';
import { type CityEconomy, readEconomy } from './economyApi.ts';
import { requestAsPlayer } from './http.ts';

export type { SkillLevel, SkillRules, SkillType } from '../../../server/src/game/people/types/peopleTypes.ts';

/** Changes how many people work in a building of the player. The server chooses the best ones. */
export function assignWorkers(buildingId: string, workers: number): Promise<CityEconomy> {
  return put(`buildings/${buildingId}/workers`, { workers });
}

/** Puts somebody to work in a building. Without one, they are free. */
export function assignPerson(personId: string, buildingId: string | null): Promise<CityEconomy> {
  return put(`people/${personId}/work`, { buildingId });
}

/** Gives somebody a tool of the inventory. With `null`, they give theirs back. */
export function giveTool(personId: string, item: string | null): Promise<CityEconomy> {
  return put(`people/${personId}/tool`, { item });
}

async function put(path: string, body: object): Promise<CityEconomy> {
  const answer = await requestAsPlayer<EconomyAnswer>(`/api/cities/mine/${path}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return readEconomy(answer);
}
