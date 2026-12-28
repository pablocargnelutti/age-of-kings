import type { MapChunk, MapOverview, MapSummary } from '../../../server/src/game/map/types/mapTypes.ts';
import { requestAsPlayer } from './http.ts';

// The server owns these types. Importing them keeps both sides in step.
export type {
  MapChunk,
  MapOverview,
  MapSummary,
  Passability,
  Resource,
  Terrain,
} from '../../../server/src/game/map/types/mapTypes.ts';

export function fetchMapSummary(signal: AbortSignal): Promise<MapSummary> {
  return requestAsPlayer('/api/map', { signal });
}

export function fetchMapOverview(signal: AbortSignal): Promise<MapOverview> {
  return requestAsPlayer('/api/map/overview', { signal });
}

export function fetchChunk(chunkX: number, chunkY: number, signal: AbortSignal): Promise<MapChunk> {
  return requestAsPlayer(`/api/map/chunks/${chunkX}/${chunkY}`, { signal });
}
