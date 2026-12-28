import type {
  SessionAnswer,
  SignInProblem,
  SignInProblemAnswer,
  SignInRequest,
  SignUpRequest,
} from '../../../server/src/connections/http/sessionTypes.ts';
import type { Player } from '../../../server/src/game/players/types/playerTypes.ts';
import { HttpError, requestJson } from './http.ts';

export type { Player, SignInProblem, SignInRequest, SignUpRequest };

/** Returns `null` when nobody is signed in. */
export async function fetchPlayer(signal: AbortSignal): Promise<Player | null> {
  return (await requestJson<SessionAnswer>('/api/session', { signal })).player;
}

export function signUp(data: SignUpRequest): Promise<Player | null> {
  return post('/api/accounts', data);
}

export function signIn(data: SignInRequest): Promise<Player | null> {
  return post('/api/session', data);
}

export async function signOut(): Promise<void> {
  await requestJson('/api/session', { method: 'DELETE' });
}

/** Why signing in or up failed, or `undefined` if the server did not say. */
export function getSignInProblem(error: unknown): SignInProblem | undefined {
  if (!(error instanceof HttpError)) return undefined;
  return (error.answer as Partial<SignInProblemAnswer> | undefined)?.problem;
}

async function post(url: string, data: object): Promise<Player | null> {
  const answer = await requestJson<SessionAnswer>(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });
  return answer.player;
}
