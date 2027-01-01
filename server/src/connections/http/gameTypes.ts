import type { GameProblem } from '../../game/GameError.ts';

/** What the server answers when something cannot be done as a player asked. */
export interface GameProblemAnswer {
  problem: GameProblem;
}
