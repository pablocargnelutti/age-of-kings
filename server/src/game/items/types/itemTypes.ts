import type { Attributes, Modifier } from '../../modifiers/types/modifierTypes.ts';
import type { Amounts } from '../../resources/types/resourceTypes.ts';

/** Something that is made in a building, as `rules/items.json` describes it. */
export interface ItemType {
  id: string;
  /** What players read. */
  name: string;
  description?: string;
  /** Name of a 3D model of the web client, which has another one for the items without it. */
  model?: string;
  /** Id of the type of building where it is made. */
  madeAt: string;
  /** Ids of the research that the player has to finish before making it. */
  requires: string[];
  /** What the city pays for each one, by the id of each resource. */
  cost: Amounts;
  /** Real seconds that each one takes. */
  craftSeconds: number;
  /** People of the city who cannot work in anything else meanwhile. */
  crafters: number;
  /** Id of the skill that they practise, and that makes them faster. */
  skill?: string;
  /** Words that modifiers can use to change several types at once. */
  tags: string[];
  /** Such as its defense, by the ids of `rules/attributes.json`. */
  attributes: Attributes;
  /** What whoever holds it gains. People can only hold the items that have some. */
  modifiers: Modifier[];
  /** The level that the building needs. It comes from the `unlocks` of `rules/buildings.json`. */
  buildingLevel: number;
}

/** How many there are of each item, by the id of its type. */
export type ItemAmounts = Record<string, number>;

/** What was asked for in a building. The items are made one after another. */
export interface CraftOrder {
  buildingId: string;
  /** Id of its `ItemType`. */
  item: string;
  amount: number;
  startedAt: Date;
  secondsEach: number;
}

/** An order that is over, with what it leaves in the city. */
export interface StoppedOrder {
  buildingId: string;
  item: string;
  made: number;
}

export interface ItemStock {
  /** Id of its `ItemType`. */
  item: string;
  amount: number;
  /** How many of them are in somebody's hands. */
  inUse: number;
  /** The ones of each item, with everything that the city has gained. */
  attributes: Attributes;
}

/** A finished building where items can be made. */
export interface CraftPlace {
  buildingId: string;
  /** Id of its `BuildingType`. The items say where they are made. */
  buildingType: string;
  /** What is being made now. */
  current: {
    item: string;
    amount: number;
    /** How many of them are already in the city. */
    made: number;
    secondsEach: number;
    /** Until the last one is finished. */
    secondsLeft: number;
  } | null;
  /** What can be made there, with what it costs and takes there. */
  itemTypes: ItemType[];
}

export type ItemProblem = 'cannotMakeThere' | 'alreadyMaking' | 'notMaking';
