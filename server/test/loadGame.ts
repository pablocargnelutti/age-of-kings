import path from 'node:path';
import type { CityRules } from '../src/game/cities/types/cityTypes.ts';
import { Game } from '../src/game/Game.ts';
import type { GameMap } from '../src/game/map/GameMap.ts';
import { readGameRules } from '../src/game/rules/gameRules.ts';

/** The tests have their own rules, so that anyone can change the ones of the game. */
export const testRules = path.join(import.meta.dirname, 'rules');

/** The game in a map with the rules of the tests, except for `changes` in the ones of cities. */
export async function loadGame(map: GameMap, changes: Partial<CityRules> = {}): Promise<Game> {
  const rules = await readGameRules(testRules);
  return new Game(map, { ...rules, cities: { ...rules.cities, ...changes } });
}
