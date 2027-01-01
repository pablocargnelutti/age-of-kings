import type { BuildingType } from '../../buildings/types/buildingTypes.ts';
import { improve, selectModifiers } from '../../modifiers/logic/modifiers.ts';
import type { Modifier, TimedModifier } from '../../modifiers/types/modifierTypes.ts';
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

/** What everybody gains in a building, no matter who they are. */
export function findPerformanceModifiers(
  modifiers: TimedModifier[],
  { id, type }: { id: string; type: BuildingType },
  at: Date,
): Modifier[] {
  return selectModifiers(modifiers, { building: type.id, buildingId: id, tags: type.tags }, at);
}

/**
 * What a person does compared to a beginner with empty hands: 1.35 with a level of 10 % and a tool of 25 %.
 * `gained` is what `findPerformanceModifiers` says of the building where they are.
 */
export function measureSkillFactor(
  person: Person,
  skill: string | null | undefined,
  rules: GameRules,
  gained: Modifier[] = [],
): number {
  if (!skill) return 1;
  const level = rules.skills.levels[findPersonLevel(person, skill, rules) - 1]!;
  const tool = rules.itemTypes.find(({ id }) => id === person.tool);
  return improve(1, [...level.modifiers, ...(tool?.modifiers ?? []), ...gained], 'performance', { skill });
}

/** How long something takes for the people who do it, in whole seconds. The better they are, the less it takes. */
export function measureTaskSeconds(
  seconds: number,
  people: Person[],
  skill: string | undefined,
  rules: GameRules,
  gained: Modifier[],
): number {
  if (people.length === 0 || seconds === 0) return seconds;
  const factors = people.map((person) => measureSkillFactor(person, skill, rules, gained));
  return Math.max(1, Math.round(seconds / averageOf(factors)));
}

export function averageOf(numbers: number[]): number {
  return numbers.reduce((total, number) => total + number, 0) / numbers.length;
}
