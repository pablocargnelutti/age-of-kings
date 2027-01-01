import type { Amounts } from '../../resources/types/resourceTypes.ts';

/**
 * What a player gains with a research. The ones of the same type add up: 20 % and 20 % are 40 %.
 * `percent` is a change: 20 is a fifth more, and -20 a fifth less.
 */
export type ResearchEffect =
  | {
      /** What a building makes, what the city can keep thanks to it, or what it costs to build. */
      type: 'production' | 'storage' | 'cost';
      /** Id of the only type of building that changes. Without it, all of them do. */
      building?: string;
      /** Id of the only resource that changes. Without it, all of them do. */
      resource?: string;
      percent: number;
    }
  /** How long it takes to build. Only for what is started later. */
  | { type: 'buildTime'; building?: string; percent: number }
  /** How many more people can work in each building. */
  | { type: 'maxWorkers'; building?: string; amount: number };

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
  effects: ResearchEffect[];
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

/** An effect that a player has from a moment on. */
export interface TimedEffect {
  effect: ResearchEffect;
  since: Date;
}

/** A finished building where something can be studied. */
export interface StudyPlace {
  buildingId: string;
  /** Id of its `BuildingType`, which says what can be studied there. */
  buildingType: string;
  /** What is being studied now. */
  current: { research: string; secondsLeft: number; totalSeconds: number } | null;
}

export type ResearchProblem =
  | 'researchMissing'
  | 'cannotStudyThere'
  | 'alreadyStudying'
  | 'alreadyResearched'
  | 'notStudying';
