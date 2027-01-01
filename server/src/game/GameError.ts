import type { BuildingProblem } from './buildings/types/buildingTypes.ts';
import type { CityProblem } from './cities/types/cityTypes.ts';
import type { ItemProblem } from './items/types/itemTypes.ts';
import type { PeopleProblem } from './people/types/peopleTypes.ts';
import type { ResearchProblem } from './research/types/researchTypes.ts';
import type { ResourceProblem } from './resources/types/resourceTypes.ts';
import type { TrainingProblem } from './training/types/trainingTypes.ts';

/** Everything that can be wrong with what a player asks for. Each module says its own. */
export type GameProblem =
  | CityProblem
  | BuildingProblem
  | ResourceProblem
  | PeopleProblem
  | ResearchProblem
  | ItemProblem
  | TrainingProblem;

/** Something cannot be done as a player asked. */
export class GameError extends Error {
  override name = 'GameError';
  readonly problem: GameProblem;

  constructor(problem: GameProblem) {
    super(`Rejected: ${problem}`);
    this.problem = problem;
  }
}
