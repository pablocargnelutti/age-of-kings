import type { MapChunk, MapSummary } from '../../api/mapApi.ts';
import type { GroundData } from './groundData.ts';

/** What the map asks the worker. A chunk can be calculated once its neighbors have been added. */
export type GroundRequest =
  | { type: 'start'; map: MapSummary; relief: Uint16Array }
  | { type: 'add'; chunk: MapChunk }
  | { type: 'calculate'; chunkX: number; chunkY: number };

export interface GroundAnswer {
  chunkX: number;
  chunkY: number;
  data: GroundData;
}
