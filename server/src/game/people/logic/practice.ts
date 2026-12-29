import type { GameRules } from '../../rules/types/ruleTypes.ts';
import type { Person } from '../types/peopleTypes.ts';
import { findPersonLevel } from './skills.ts';

const MINUTE = 60_000;

/** A person after doing the same from one moment to another. What ended meanwhile leaves them free. */
export function practise(person: Person, from: Date, to: Date, rules: GameRules): Person {
  const { task, experience } = person;
  if (!task) return person;
  const isOver = task.endsAt !== null && task.endsAt <= to;
  const end = isOver ? task.endsAt! : to;
  const learned = { ...experience };
  if (task.skill !== null) {
    learned[task.skill] = (learned[task.skill] ?? 0) + Math.max(0, end.getTime() - from.getTime()) / MINUTE;
  }
  if (isOver && task.kind === 'training') {
    const training = rules.trainingTypes.find(({ id }) => id === task.training);
    // A training that is no longer in the rules teaches nothing.
    if (training) {
      const { minutes } = rules.skills.levels[training.toLevel - 1]!;
      learned[training.skill] = Math.max(learned[training.skill] ?? 0, minutes);
    }
  }
  return { ...person, experience: learned, task: isOver ? null : task };
}

/** When a person will be better or free, if they go on like this. `undefined` if nothing will change. */
export function findNextChange(person: Person, from: Date, rules: GameRules): Date | undefined {
  const { task, experience } = person;
  if (!task) return undefined;
  const changes = task.endsAt ? [task.endsAt] : [];
  if (task.skill !== null) {
    const next = rules.skills.levels[findPersonLevel(person, task.skill, rules)];
    if (next) {
      const minutes = next.minutes - (experience[task.skill] ?? 0);
      changes.push(new Date(from.getTime() + Math.ceil(minutes * MINUTE)));
    }
  }
  return changes.sort((a, b) => a.getTime() - b.getTime())[0];
}
