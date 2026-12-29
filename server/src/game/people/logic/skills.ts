import type { GameRules } from '../../rules/types/ruleTypes.ts';
import type { Person, SkillLevel } from '../types/peopleTypes.ts';

/** Practice is counted with decimals, and adding them up can leave a tiny part missing. */
const TOLERANCE = 1e-6;

/** The level that somebody has reached with some minutes of practice. The first one is 1. */
export function findSkillLevel(levels: SkillLevel[], minutes: number): number {
  const next = levels.findIndex((level) => level.minutes > minutes + TOLERANCE);
  return next === -1 ? levels.length : next;
}

/** The level of a person in a skill. */
export function findPersonLevel({ experience }: Person, skill: string, { skills }: GameRules): number {
  return findSkillLevel(skills.levels, experience[skill] ?? 0);
}

/** What a person does compared to a beginner with empty hands: 1.35 with a level of 10 % and a tool of 25 %. */
export function measureSkillFactor(person: Person, skill: string | null | undefined, rules: GameRules): number {
  if (!skill) return 1;
  const { percent } = rules.skills.levels[findPersonLevel(person, skill, rules) - 1]!;
  const tool = rules.itemTypes.find(({ id }) => id === person.tool)?.tool;
  return 1 + (percent + (tool?.skill === skill ? tool.percent : 0)) / 100;
}

/** How long something takes for the people who do it, in whole seconds. The better they are, the less it takes. */
export function measureTaskSeconds(seconds: number, people: Person[], skill: string | undefined, rules: GameRules): number {
  if (people.length === 0 || seconds === 0) return seconds;
  const factors = people.map((person) => measureSkillFactor(person, skill, rules));
  return Math.max(1, Math.round(seconds / averageOf(factors)));
}

export function averageOf(numbers: number[]): number {
  return numbers.reduce((total, number) => total + number, 0) / numbers.length;
}
