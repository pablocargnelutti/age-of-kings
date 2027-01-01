import { improveBuilding } from '../../buildings/logic/improveBuilding.ts';
import type { CityState } from '../../cities/types/cityState.ts';
import { measureProduction } from '../../resources/logic/production.ts';
import type { GameRules } from '../../rules/types/ruleTypes.ts';
import { secondsUntil } from '../../shared/time.ts';
import type { Person, PersonSummary, TaskKind, Workplace } from '../types/peopleTypes.ts';
import { findSkillLevel } from './skills.ts';

/** The people of a city who neither work, nor study, nor make items, nor are in a training. */
export function findFreePeople(people: Person[]): Person[] {
  return people.filter(({ task }) => !task);
}

/** The people who do something in a building. */
export function findPeopleAt(people: Person[], buildingId: string, kind: TaskKind): Person[] {
  return people.filter(({ task }) => task?.buildingId === buildingId && task.kind === kind);
}

/** The finished buildings of a city where people can work. */
export function describeWorkplaces({ buildings, modifiers }: CityState, now: Date): Workplace[] {
  return buildings.flatMap(({ id, type, workers, workerLimit, finishedAt }) => {
    const { work } = improveBuilding(type, modifiers, now, id);
    if (!work || finishedAt > now) return [];
    const perMinute = measureProduction(work, workers);
    return [
      {
        buildingId: id,
        produces: work.produces,
        workers: workers.length,
        maxWorkers: workerLimit,
        typeMaxWorkers: work.maxWorkers,
        perMinute,
      },
    ];
  });
}

export function describePeople(people: Person[], { skills }: GameRules, now: Date): PersonSummary[] {
  return people.map(({ id, name, tool, experience, task }) => ({
    id,
    name,
    tool,
    skills: skills.skills.flatMap(({ id: skill }) => {
      const minutes = experience[skill] ?? 0;
      return minutes > 0 ? [{ skill, level: findSkillLevel(skills.levels, minutes), minutes }] : [];
    }),
    task: task && {
      kind: task.kind,
      buildingId: task.buildingId,
      skill: task.skill,
      training: task.training,
      secondsLeft: task.endsAt && secondsUntil(task.endsAt, now),
      totalSeconds: task.endsAt && secondsUntil(task.endsAt, task.startedAt),
    },
  }));
}
