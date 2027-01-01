import { type CityEconomy, requestEconomy } from './economyApi.ts';

export type { SkillLevel, SkillRules, SkillType } from '../../../server/src/game/people/types/peopleTypes.ts';

/** Puts somebody to work in a building, also if they were working in another. Without one, they are free. */
export function assignPerson(personId: string, buildingId: string | null): Promise<CityEconomy> {
  return put(`people/${personId}/work`, { buildingId });
}

/** Gives somebody a tool of the inventory. With `null`, they give theirs back. */
export function giveTool(personId: string, item: string | null): Promise<CityEconomy> {
  return put(`people/${personId}/tool`, { item });
}

function put(path: string, body: object): Promise<CityEconomy> {
  return requestEconomy(`/api/cities/mine/${path}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
