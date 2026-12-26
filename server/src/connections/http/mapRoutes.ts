import type { FastifyInstance } from 'fastify';
import type { GameMap } from '../../game/map/GameMap.ts';

interface ChunkParams {
  chunkX: number;
  chunkY: number;
}

const chunkParamsSchema = {
  type: 'object',
  properties: {
    chunkX: { type: 'integer' },
    chunkY: { type: 'integer' },
  },
  required: ['chunkX', 'chunkY'],
};

export async function mapRoutes(server: FastifyInstance, { map }: { map: GameMap }) {
  server.get('/', async () => map.getSummary());

  server.get('/overview', async () => map.getOverview());

  server.get<{ Params: ChunkParams }>(
    '/chunks/:chunkX/:chunkY',
    { schema: { params: chunkParamsSchema } },
    async (request, reply) => {
      const { chunkX, chunkY } = request.params;
      const chunk = map.getChunk(chunkX, chunkY);
      if (!chunk) {
        return reply.code(404).send({ error: `Chunk (${chunkX}, ${chunkY}) is outside the map` });
      }
      return chunk;
    },
  );
}
