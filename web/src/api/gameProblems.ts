import type { GameProblemAnswer } from '../../../server/src/connections/http/gameTypes.ts';
import type { GameProblem } from '../../../server/src/game/GameError.ts';
import { HttpError } from './http.ts';

export type { GameProblem };

/** Why the server rejected what the player asked for, or `undefined` if it did not say. */
export function getGameProblem(error: unknown): GameProblem | undefined {
  if (!(error instanceof HttpError)) return undefined;
  return (error.answer as Partial<GameProblemAnswer> | undefined)?.problem;
}
