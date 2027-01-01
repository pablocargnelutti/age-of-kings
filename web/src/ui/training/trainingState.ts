import { type CityEconomy, type FinishedBuilding, type Person, stockAt } from '../../api/economyApi.ts';
import type { TrainingType } from '../../api/trainingApi.ts';
import { canMove } from '../people/personState.ts';
import { nameOf } from '../shared/names.ts';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';

/** The people who are now in a training of a building. */
export function findTrainees(people: Person[], buildingId: string, training?: string): Person[] {
  return people.filter(
    ({ task }) =>
      task?.kind === 'training' && task.buildingId === buildingId && (training === undefined || task.training === training),
  );
}

/** The people who can begin a training now, the free ones first. */
export function findCandidates({ skill, fromLevel, toLevel }: TrainingType, people: Person[]): Person[] {
  const candidates = people.filter((person) => {
    const level = person.skills.find((known) => known.skill === skill)?.level ?? 1;
    return canMove(person) && level >= fromLevel && level < toLevel;
  });
  return candidates.toSorted((a, b) => Number(a.task !== undefined) - Number(b.task !== undefined));
}

/** Why nobody can begin a training now, or `undefined` if somebody can. The server checks it again. */
export function findTrainingObstacle(
  type: TrainingType,
  { buildingId, level }: FinishedBuilding,
  economy: CityEconomy,
  researchTypes: { id: string; name: string }[],
  now: number,
): string | undefined {
  if (level < type.buildingLevel) return `Needs level ${type.buildingLevel} of the building`;
  const missing = type.requires.filter((id) => !economy.researched.includes(id));
  if (missing.length > 0) return `Needs ${missing.map((id) => nameOf(researchTypes, id)).join(', ')}`;
  if (findTrainees(economy.people, buildingId, type.id).length >= type.places) return GAME_PROBLEMS.noPlaceLeft;
  if (findCandidates(type, economy.people).length === 0) return 'Nobody can take it now';
  const isMissing = ([resource, price]: [string, number]) => stockAt(economy, resource, now) < price;
  return Object.entries(type.cost).some(isMissing) ? GAME_PROBLEMS.notEnoughResources : undefined;
}
