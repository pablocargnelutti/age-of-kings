import type { PrismaClient } from '../../database/database.ts';
import type { Game } from '../../game/Game.ts';

/** What the routes of every module of the game receive. */
export interface GameRoutesOptions {
  game: Game;
  database: PrismaClient;
}

/** For the routes about one building of the player. */
export interface BuildingParams {
  buildingId: string;
}

/** For the routes about one person of the city of the player. */
export interface PersonParams {
  personId: string;
}

export const personParamsSchema = {
  type: 'object',
  properties: { personId: { type: 'string', format: 'uuid' } },
  required: ['personId'],
};

export const buildingParamsSchema = {
  type: 'object',
  properties: { buildingId: { type: 'string', format: 'uuid' } },
  required: ['buildingId'],
};
