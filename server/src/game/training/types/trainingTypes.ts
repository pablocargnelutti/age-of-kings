import type { Amounts } from '../../resources/types/resourceTypes.ts';

/** A course that a building gives, as `rules/training.json` describes it. */
export interface TrainingType {
  id: string;
  /** What players read. */
  name: string;
  description?: string;
  /** Id of the skill that it teaches. */
  skill: string;
  /** The level that a person needs in that skill to begin. The first one is 1. */
  fromLevel: number;
  /** The level that they have at the end. */
  toLevel: number;
  /** Id of the type of building that gives it. */
  taughtAt: string;
  /** The level that the building needs. It comes from the `unlocks` of `rules/buildings.json`. */
  buildingLevel: number;
  /** Ids of the research that the player has to finish before. */
  requires: string[];
  /** What the city pays for each person, by the id of each resource. */
  cost: Amounts;
  /** Real seconds that it takes. */
  trainingSeconds: number;
  /** How many people can be in it at once, in each building. */
  places: number;
}

export type TrainingProblem =
  | 'cannotTrainThere'
  | 'notSkilledEnough'
  | 'alreadyTrained'
  | 'noPlaceLeft'
  | 'notTraining';
