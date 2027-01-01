import type { GameRules } from '../../rules/types/ruleTypes.ts';
import type { Person } from '../types/peopleTypes.ts';
import { measureSkillFactor } from './skills.ts';

/**
 * The best people for something first, with what they hold. Between two who do it equally well, the one with less
 * practice in everything goes first, so that nobody takes an expert farmer to the forest.
 */
export function rankPeople(people: Person[], skill: string | undefined, rules: GameRules): Person[] {
  const practiceOf = ({ experience }: Person) => Object.values(experience).reduce((total, minutes) => total + minutes, 0);
  return people.toSorted(
    (a, b) =>
      measureSkillFactor(b, skill, rules) - measureSkillFactor(a, skill, rules) ||
      practiceOf(a) - practiceOf(b) ||
      a.name.localeCompare(b.name),
  );
}

/** The names of some new people. They are only repeated when there are none left. */
export function pickNames(names: string[], count: number, random: () => number): string[] {
  const picked: string[] = [];
  let left: string[] = [];
  while (picked.length < count) {
    if (left.length === 0) left = [...names];
    picked.push(...left.splice(Math.floor(random() * left.length), 1));
  }
  return picked;
}
