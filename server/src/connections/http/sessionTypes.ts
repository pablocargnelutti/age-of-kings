import type { Player, PlayerProblem } from '../../game/players/types/playerTypes.ts';
import type { AccountProblem, Credentials } from '../../users/accountTypes.ts';

export interface SignUpRequest extends Credentials {
  playerName: string;
}

export type SignInRequest = Credentials;

export interface SessionAnswer {
  /** `null` when nobody is signed in. */
  player: Player | null;
}

/** Why a request to sign up or sign in was rejected. */
export type SignInProblem = AccountProblem | PlayerProblem | 'wrongCredentials' | 'tooManyAttempts';

export interface SignInProblemAnswer {
  problem: SignInProblem;
}
