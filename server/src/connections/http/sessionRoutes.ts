import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '../../database/database.ts';
import { createPlayer, findPlayer, PlayerError } from '../../game/players/players.ts';
import { AccountError, checkCredentials, prepareAccount, saveAccount } from '../../users/accounts.ts';
import type { PlayerSession } from './playerSession.ts';
import type { SessionAnswer, SignInProblem, SignInProblemAnswer, SignInRequest, SignUpRequest } from './sessionTypes.ts';

/** Per address, for signing up and signing in together. Slows down whoever tries to guess passwords. */
export const MAX_ATTEMPTS_PER_MINUTE = 10;

const PROBLEM_STATUS: Record<SignInProblem, number> = {
  invalidEmail: 400,
  invalidPassword: 400,
  invalidName: 400,
  emailTaken: 409,
  nameTaken: 409,
  wrongCredentials: 401,
  tooManyAttempts: 429,
};

class SignInError extends Error {
  readonly problem: SignInProblem;

  constructor(problem: SignInProblem) {
    super(`Sign-in rejected: ${problem}`);
    this.problem = problem;
  }
}

const signInBodySchema = {
  type: 'object',
  properties: { email: { type: 'string' }, password: { type: 'string' } },
  required: ['email', 'password'],
};

const signUpBodySchema = {
  type: 'object',
  properties: { ...signInBodySchema.properties, playerName: { type: 'string' } },
  required: [...signInBodySchema.required, 'playerName'],
};

export interface SessionRoutesOptions {
  database: PrismaClient;
  session: PlayerSession;
}

export async function sessionRoutes(server: FastifyInstance, { database, session }: SessionRoutesOptions) {
  await server.register(rateLimit, { global: false });
  const limitAttempts = server.rateLimit({
    max: MAX_ATTEMPTS_PER_MINUTE,
    timeWindow: '1 minute',
    groupId: 'sign-in',
    errorResponseBuilder: () => new SignInError('tooManyAttempts'),
  });

  server.setErrorHandler((error, _request, reply) => {
    if (error instanceof AccountError || error instanceof PlayerError || error instanceof SignInError) {
      const answer: SignInProblemAnswer = { problem: error.problem };
      return reply.code(PROBLEM_STATUS[error.problem]).send(answer);
    }
    throw error;
  });

  server.get('/session', async (request, reply): Promise<SessionAnswer> => {
    return { player: (await session.findPlayer(request, reply)) ?? null };
  });

  server.post<{ Body: SignUpRequest }>(
    '/accounts',
    { schema: { body: signUpBodySchema }, onRequest: limitAttempts },
    async (request, reply): Promise<SessionAnswer> => {
      const { email, password, playerName } = request.body;
      const account = await prepareAccount({ email, password });
      // Both or none: if the name is taken, the email has to stay free for the next attempt.
      const { accountId, player } = await database.$transaction(async (transaction) => {
        const accountId = await saveAccount(transaction, account);
        return { accountId, player: await createPlayer(transaction, accountId, playerName) };
      });
      await session.start(reply, accountId);
      reply.code(201);
      return { player };
    },
  );

  server.post<{ Body: SignInRequest }>(
    '/session',
    { schema: { body: signInBodySchema }, onRequest: limitAttempts },
    async (request, reply): Promise<SessionAnswer> => {
      const accountId = await checkCredentials(database, request.body);
      if (!accountId) throw new SignInError('wrongCredentials');
      await session.start(reply, accountId);
      return { player: (await findPlayer(database, accountId)) ?? null };
    },
  );

  server.delete('/session', async (request, reply): Promise<SessionAnswer> => {
    await session.end(request, reply);
    return { player: null };
  });
}
