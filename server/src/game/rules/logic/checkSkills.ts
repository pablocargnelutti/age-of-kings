import { GameFileError } from '../../shared/GameFileError.ts';
import type { GameRules } from '../types/ruleTypes.ts';

/** Fails if a building, a research or an item names a skill that does not exist. */
export function checkSkills({ skills, buildingTypes, researchTypes, itemTypes }: GameRules): void {
  const check = (file: string, id: string, skill: string | undefined) => {
    if (skill === undefined || skills.skills.some((other) => other.id === skill)) return;
    throw new GameFileError(`${file}: "skill" of "${id}" has the unknown skill "${skill}"`);
  };
  for (const { id, work } of buildingTypes) check('buildings.json', id, work?.skill);
  for (const { id, skill } of researchTypes) check('research.json', id, skill);
  for (const { id, skill, tool } of itemTypes) {
    check('items.json', id, skill);
    check('items.json', id, tool?.skill);
  }
}
