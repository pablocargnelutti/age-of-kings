import { GameFileError } from '../../shared/GameFileError.ts';
import type { GameRules } from '../types/ruleTypes.ts';

/** Fails if a training names something that does not exist, or a level that cannot be reached. */
export function checkTraining(rules: GameRules): void {
  const has = (things: { id: string }[], id: string) => things.some((thing) => thing.id === id);
  const { skills, levels } = rules.skills;
  for (const { id, skill, toLevel, taughtAt, requires, cost } of rules.trainingTypes) {
    const fail = (reason: string) => {
      throw new GameFileError(`training.json: ${reason}`);
    };
    if (!has(skills, skill)) fail(`"skill" of "${id}" has the unknown skill "${skill}"`);
    if (toLevel > levels.length) fail(`"toLevel" of "${id}" is ${toLevel}, but skills.json has ${levels.length} levels`);
    if (!has(rules.buildingTypes, taughtAt)) fail(`"taughtAt" of "${id}" has the unknown building "${taughtAt}"`);
    const research = requires.find((other) => !has(rules.researchTypes, other));
    if (research) fail(`"requires" of "${id}" has the unknown research "${research}"`);
    const resource = Object.keys(cost).find((other) => !has(rules.resources, other));
    if (resource) fail(`"cost" of "${id}" has the resource "${resource}", which is not in resources.json`);
  }
}
