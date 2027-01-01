import { readModifiers } from '../../modifiers/files/modifierFiles.ts';
import { GameFileError } from '../../shared/GameFileError.ts';
import { asList, asObject, assertUniqueIds, asString, asWholeNumber, readJson } from '../../shared/jsonFile.ts';
import type { SkillLevel, SkillRules, SkillType } from '../types/peopleTypes.ts';

export async function readSkillRules(file: string): Promise<SkillRules> {
  const rules = asObject(await readJson(file), `${file}:`);
  const skills = asList(rules.skills, `${file}: "skills"`).map((item, index): SkillType => {
    const entry = asObject(item, `${file}: skill ${index}`);
    const id = asString(entry.id, `${file}: "id" of skill ${index}`);
    const skill: SkillType = { id, name: asString(entry.name, `${file}: "name" of "${id}"`) };
    if (entry.description !== undefined) {
      skill.description = asString(entry.description, `${file}: "description" of "${id}"`);
    }
    return skill;
  });
  assertUniqueIds(skills, file);

  const levels = asList(rules.levels, `${file}: "levels"`).map((item, index): SkillLevel => {
    const label = `${file}: level ${index + 1}`;
    const entry = asObject(item, label);
    return {
      name: asString(entry.name, `${label}, "name",`),
      minutes: asWholeNumber(entry.minutes, `${label}, "minutes",`),
      modifiers: readModifiers(entry.modifiers ?? [], `${label}, "modifiers"`),
    };
  });
  if (levels[0]!.minutes !== 0) throw new GameFileError(`${file}: "minutes" of the first level must be 0`);
  const wrong = levels.findIndex(({ minutes }, index) => index > 0 && minutes <= levels[index - 1]!.minutes);
  if (wrong !== -1) throw new GameFileError(`${file}: level ${wrong + 1} must need more "minutes" than the one before`);
  return { skills, levels };
}

/** The names that new people can have. */
export async function readNames(file: string): Promise<string[]> {
  return asList(await readJson(file), `${file}:`).map((name) => asString(name, `${file}: each name`));
}
