import type { Modifier } from '../../modifiers/types/modifierTypes.ts';

/** A field where people get better with practice, as `rules/skills.json` describes it. */
export interface SkillType {
  id: string;
  /** What players read. */
  name: string;
  description?: string;
}

/** How good somebody is. The levels are the same in every skill, and the first one is 1. */
export interface SkillLevel {
  /** What players read. */
  name: string;
  /** Minutes of practice that it takes to reach it. */
  minutes: number;
  /** What somebody of this level gains, only in the skill where they have it. */
  modifiers: Modifier[];
}

export interface SkillRules {
  skills: SkillType[];
  /** From the worst to the best. */
  levels: SkillLevel[];
}

/** What a building, a research or an item can keep somebody busy with. */
export type TaskKind = 'work' | 'research' | 'craft' | 'training';

/** What somebody is doing. */
export interface Task {
  kind: TaskKind;
  buildingId: string;
  /** Id of the skill that they practise meanwhile, or `null` if there is none. A training gives its level only at the end. */
  skill: string | null;
  /** Id of a `TrainingType`, only in a training. */
  training: string | null;
  startedAt: Date;
  /** `null` in work, which does not end on its own. */
  endsAt: Date | null;
}

/** Minutes of practice, by the id of each skill. */
export type Experience = Record<string, number>;

/** Somebody who lives in a city. */
export interface Person {
  id: string;
  name: string;
  experience: Experience;
  /** Id of the `ItemType` that they hold. */
  tool: string | null;
  /** `null` when they are free. */
  task: Task | null;
}

/** What the player sees of somebody. */
export interface PersonSummary {
  id: string;
  name: string;
  tool: string | null;
  /** The skills that they have practised. The level is the place in `SkillRules.levels`, from 1. */
  skills: { skill: string; level: number; minutes: number }[];
  task: {
    kind: TaskKind;
    buildingId: string;
    skill: string | null;
    training: string | null;
    /** `null` in both when it does not end on its own. */
    secondsLeft: number | null;
    totalSeconds: number | null;
  } | null;
}

/** A finished building where people can work. */
export interface Workplace {
  buildingId: string;
  /** Id of the resource. */
  produces: string;
  workers: number;
  /** What this building admits. */
  maxWorkers: number;
  /** What it would admit with enough of what it gathers around. */
  typeMaxWorkers: number;
  perMinute: number;
}

export type PeopleProblem =
  | 'cannotWorkThere'
  | 'tooManyWorkers'
  | 'notEnoughPeople'
  | 'personNotFound'
  | 'personBusy'
  | 'notATool'
  | 'noToolLeft';
