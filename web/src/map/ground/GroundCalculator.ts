import type { MapChunk, MapSummary } from '../../api/mapApi.ts';
import type { GroundAnswer, GroundRequest } from './groundWorkerMessages.ts';
import { chunkKey } from './TileStore.ts';

/** Calculates the ground of the chunks in another thread, and keeps it until it is drawn. */
export class GroundCalculator {
  private readonly worker = new Worker(new URL('./ground.worker.ts', import.meta.url), {
    type: 'module',
  });
  private readonly calculating = new Set<string>();
  private readonly ready: GroundAnswer[] = [];

  constructor(map: MapSummary, relief: Uint16Array) {
    this.worker.addEventListener('message', ({ data }: MessageEvent<GroundAnswer>) => {
      this.ready.push(data);
    });
    this.send({ type: 'start', map, relief });
  }

  get isBusy(): boolean {
    return this.calculating.size > 0;
  }

  add(chunk: MapChunk): void {
    this.send({ type: 'add', chunk });
  }

  /** Does nothing if the chunk was already asked for and has not been taken yet. */
  request(chunkX: number, chunkY: number): void {
    const key = chunkKey(chunkX, chunkY);
    if (this.calculating.has(key)) return;
    this.calculating.add(key);
    this.send({ type: 'calculate', chunkX, chunkY });
  }

  /** The next chunk that is ready, if there is any. */
  take(): GroundAnswer | undefined {
    const answer = this.ready.shift();
    if (answer) this.calculating.delete(chunkKey(answer.chunkX, answer.chunkY));
    return answer;
  }

  dispose(): void {
    this.worker.terminate();
  }

  private send(request: GroundRequest): void {
    this.worker.postMessage(request);
  }
}
