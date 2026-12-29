import type { Modifier } from '../../modifiers/types/modifierTypes.ts';
import type { Amounts } from '../../resources/types/resourceTypes.ts';

/** Something to study, as `rules/research.json` describes it. The buildings say which research they need. */
export interface ResearchType {
  id: string;
  /** What players read. */
  name: string;
  description?: string;
  /** Name of an icon of the web client, which has another one for the research without it. */
  icon?: string;
  /** Id of the type of building where it is studied. */
  studiedAt: string;
  /** Ids of the research that has to be finished before. */
  requires: string[];
  /** What the city pays when it starts, by the id of each resource. */
  cost: Amounts;
  /** Real seconds that it takes. */
  researchSeconds: number;
  /** People of the city who cannot work in anything else meanwhile. */
  researchers: number;
  /** Id of the skill that they practise, and that makes them faster. */
  skill?: string;
  /** What the player gains with it. */
  modifiers: Modifier[];
  /** The level that the building needs. It comes from the `unlocks` of `rules/buildings.json`. */
  buildingLevel: number;
}

/** A research that a player has finished, or that is still going on. */
export interface PlayerResearch {
  /** Id of its `ResearchType`. */
  research: string;
  /** Where it was started, or `null` if that building is gone. */
  buildingId: string | null;
  startedAt: Date;
  finishedAt: Date;
}

/** A finished building where something can be studied. */
export interface StudyPlace {
  buildingId: string;
  /** Id of its `BuildingType`, which says what can be studied there. */
  buildingType: string;
  /** What is being studied now. */
  current: { research: string; secondsLeft: number; totalSeconds: number } | null;
  /** What can be studied there, with what it costs and takes there. */
  researchTypes: ResearchType[];
}

export type ResearchProblem =
  | 'researchMissing'
  | 'cannotStudyThere'
  | 'alreadyStudying'
  | 'alreadyResearched'
  | 'notStudying';
