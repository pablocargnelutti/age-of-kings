import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Database } from '../../database/database.ts';
import { findPlayer } from '../../game/players/players.ts';
import type { Player } from '../../game/players/types/playerTypes.ts';
import { endSession, SESSION_LENGTH, startSession, resumeSession } from '../../users/sessions.ts';

const COOKIE_NAME = 'session';

declare module 'fastify' {
  interface FastifyRequest {
    /** Who is asking. Only exists in the routes that `requirePlayer` protects. */
    player: Player;
  }
}

/** Remembers in a cookie who is using the browser. */
export class PlayerSession {
  private readonly database: Database;
  private readonly secureCookies: boolean;

  constructor(database: Database, secureCookies: boolean) {
    this.database = database;
    this.secureCookies = secureCookies;
  }

  async start(reply: FastifyReply, accountId: string): Promise<void> {
    this.sendCookie(reply, await startSession(this.database, accountId));
  }

  async end(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const token = request.cookies[COOKIE_NAME];
    if (token) await endSession(this.database, token);
    reply.clearCookie(COOKIE_NAME, { path: '/' });
  }

  /** Returns `undefined` if nobody is signed in. */
  async findPlayer(request: FastifyRequest, reply: FastifyReply): Promise<Player | undefined> {
    const token = request.cookies[COOKIE_NAME];
    if (!token) return undefined;
    const session = await resumeSession(this.database, token);
    if (!session) return undefined;
    if (session.renewed) this.sendCookie(reply, token);
    return findPlayer(this.database, session.accountId);
  }

  /** Makes every route of `server` answer 401 unless a player is signed in. */
  requirePlayer(server: FastifyInstance): void {
    server.decorateRequest('player');
    server.addHook('onRequest', async (request, reply) => {
      const player = await this.findPlayer(request, reply);
      if (!player) return reply.code(401).send({ error: 'Sign in first' });
      request.player = player;
    });
  }

  private sendCookie(reply: FastifyReply, token: string): void {
    reply.setCookie(COOKIE_NAME, token, {
      path: '/',
      // Code in the page cannot read it, and other sites cannot use it to send orders.
      httpOnly: true,
      sameSite: 'lax',
      secure: this.secureCookies,
      maxAge: SESSION_LENGTH / 1000,
    });
  }
}
