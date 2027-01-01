import type { BuildingType } from '../../buildings/types/buildingTypes.ts';

/** How much there is of each resource, by its id. The ids are the ones of `rules/resources.json`. */
export type Amounts = Record<string, number>;

/** A resource that cities keep, as `rules/resources.json` describes it. What the map has is another list. */
export interface ResourceType {
  id: string;
  /** What players read. */
  name: string;
  /** Name of an icon of the web client, which has another one for the resources without it. */
  icon?: string;
  /** What a new city has. */
  startingAmount: number;
}

export interface StockItem {
  /** Id of the resource. */
  resource: string;
  amount: number;
  capacity: number;
  /** While there is room for it. */
  perMinute: number;
}

/** What a building does for the stock of its city. */
export interface StockBuilding {
  id: string;
  type: BuildingType;
  /** Before this moment it neither stores nor produces. */
  finishedAt: Date;
  /** One number for each person who works in it: what they do compared to a beginner, such as 1.25. */
  workers: number[];
}

export type ResourceProblem = 'notEnoughResources';
