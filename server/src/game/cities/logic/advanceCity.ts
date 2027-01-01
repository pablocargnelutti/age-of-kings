import type { TimedModifier } from '../../modifiers/types/modifierTypes.ts';
import { findNextChange, practise } from '../../people/logic/practice.ts';
import { findPerformanceModifiers, measureSkillFactor } from '../../people/logic/skills.ts';
import { findPeopleAt } from '../../people/logic/workforce.ts';
import type { Person } from '../../people/types/peopleTypes.ts';
import { addProduction } from '../../resources/logic/production.ts';
import type { Amounts, StockBuilding } from '../../resources/types/resourceTypes.ts';
import type { GameRules } from '../../rules/types/ruleTypes.ts';

const MINUTE = 60_000;

/** What changes in a city with time, even if nobody is playing. */
interface Progress {
  stock: Amounts;
  people: Person[];
}

type Place = Omit<StockBuilding, 'workers'>;

/**
 * What a city has now and what its people know, from how it was at `since`. It only works if the player changed nothing
 * in all that time. What ends on its own, such as a construction, a training or a level of experience, is taken into account.
 */
export function advanceCity(
  { stock, people }: Progress,
  buildings: Place[],
  modifiers: TimedModifier[],
  rules: GameRules,
  since: Date,
  now: Date,
): Progress {
  // Everything that changes the production or the capacity splits the time, and each part is counted apart.
  const ends = [...buildings.map(({ finishedAt }) => finishedAt), ...modifiers.map((modifier) => modifier.since)];
  let start = since;
  while (start < now) {
    const levels = people.flatMap((person) => findNextChange(person, start, rules) ?? []);
    const changes = [...ends, ...levels].filter((time) => time > start && time < now);
    const end = changes.reduce((first, time) => (time < first ? time : first), now);
    const minutes = (end.getTime() - start.getTime()) / MINUTE;
    stock = addProduction(stock, addWorkers(buildings, people, rules, modifiers, start), modifiers, start, minutes);
    people = people.map((person) => practise(person, start, end, rules));
    start = end;
  }
  return { stock, people };
}

/** The buildings of a city with what each of their workers does at a moment. */
export function addWorkers<T extends Place>(
  buildings: T[],
  people: Person[],
  rules: GameRules,
  modifiers: TimedModifier[],
  at: Date,
): (T & StockBuilding)[] {
  return buildings.map((building) => {
    const gained = findPerformanceModifiers(modifiers, building, at);
    const workers = findPeopleAt(people, building.id, 'work').map((person) =>
      measureSkillFactor(person, building.type.work?.skill, rules, gained),
    );
    return { ...building, workers };
  });
}
