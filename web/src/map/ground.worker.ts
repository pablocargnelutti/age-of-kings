import { calculateGround } from './groundData.ts';
import type { GroundAnswer, GroundRequest } from './groundWorkerMessages.ts';
import { MountainRelief } from './MountainRelief.ts';
import { TileStore } from './TileStore.ts';

// Runs in its own thread, so the map keeps moving while new ground is calculated.

let store: TileStore;
let relief: MountainRelief;

self.addEventListener('message', ({ data: request }: MessageEvent<GroundRequest>) => {
  switch (request.type) {
    case 'start':
      store = new TileStore(request.map);
      relief = new MountainRelief(request.relief);
      break;
    case 'add':
      store.add(request.chunk);
      break;
    case 'calculate': {
      const { chunkX, chunkY } = request;
      const data = calculateGround(store, relief, store.get(chunkX, chunkY)!);
      const answer: GroundAnswer = { chunkX, chunkY, data };
      self.postMessage(answer, {
        transfer: [
          data.shape.heights.buffer,
          data.mesh.positions.buffer,
          data.mesh.normals.buffer,
          data.mesh.indices.buffer,
          data.shapeTexels.values.buffer,
          data.coverTexels.values.buffer,
        ],
      });
    }
  }
});
