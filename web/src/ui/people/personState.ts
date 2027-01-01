import type { CityEconomy, Person } from '../../api/economyApi.ts';
import type { SkillLevel, SkillRules } from '../../api/peopleApi.ts';

/** How good somebody is in a skill. */
export interface SkillProgress {
  /** From 1. */
  level: number;
  /** What the level is called, and what it gives. */
  rank: SkillLevel;
  /** From 0 to 1, how close the next level is. It is 1 in the last one. */
  progress: number;
}

/** It counts what is practised since the server answered. The level only changes when the server says so. */
export function findSkillProgress(
  person: Person,
  skill: string,
  { levels }: SkillRules,
  { countedAt }: CityEconomy,
  now: number,
): SkillProgress {
  const { level, minutes } = person.skills.find((known) => known.skill === skill) ?? { level: 1, minutes: 0 };
  const isPractising = person.task?.skill === skill;
  const practised = minutes + (isPractising ? Math.max(0, now - countedAt) / 60_000 : 0);
  const rank = levels[level - 1]!;
  const next = levels[level];
  const progress = next ? Math.min(1, Math.max(0, (practised - rank.minutes) / (next.minutes - rank.minutes))) : 1;
  return { level, rank, progress };
}

/** Whether somebody can leave what they are doing. A research, an order or a training has to be cancelled first. */
export function canMove({ task }: Person): boolean {
  return !task || task.kind === 'work';
}
