/** A finished building where people can work. */
export interface Workplace {
  buildingId: string;
  /** Id of the resource. */
  produces: string;
  workers: number;
  maxWorkers: number;
  perMinute: number;
}

export type PeopleProblem = 'cannotWorkThere' | 'tooManyWorkers' | 'notEnoughPeople';
