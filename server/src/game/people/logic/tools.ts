import type { Person } from '../types/peopleTypes.ts';

/** How many people hold an item. */
export function countHeld(people: Person[], item: string): number {
  return people.filter(({ tool }) => tool === item).length;
}
