/**
 * What a player gains with a research, as a change in percent: 20 is a fifth more, and -20 a fifth less.
 * Without `resource`, it is for all of them. Several effects of the same type add up: 20 and 20 are 40.
 */
export type ResearchEffect =
  /** What the buildings of a city make. */
  | { type: 'production'; resource?: string; percent: number }
  /** What a city can keep. */
  | { type: 'storage'; resource?: string; percent: number }
  /** How long it takes to build. Only for what is started later. */
  | { type: 'buildTime'; percent: number };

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
  cost: Record<string, number>;
  /** Real seconds that it takes. */
  researchSeconds: number;
  /** People of the city who cannot work in anything else meanwhile. */
  researchers: number;
  effects: ResearchEffect[];
}

/** A research that a player has finished, or that is still going on. */
export interface PlayerResearch {
  /** Id of its `ResearchType`. */
  research: string;
  /** Where it was started, or `null` if that building is gone. */
  buildingId: string | null;
  finishedAt: Date;
}

/** An effect that a player has from a moment on. */
export interface TimedEffect {
  effect: ResearchEffect;
  since: Date;
}
