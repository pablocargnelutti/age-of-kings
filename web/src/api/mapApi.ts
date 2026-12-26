import type { MapChunk, MapOverview, MapSummary } from '../../../server/src/game/map/mapTypes.ts';

// The server owns these types. Importing them keeps both sides in step.
export type {
  MapChunk,
  MapOverview,
  MapSummary,
  Passability,
  Resource,
  Terrain,
} from '../../../server/src/game/map/mapTypes.ts';

export function fetchMapSummary(signal: AbortSignal): Promise<MapSummary> {
  return getJson('/api/map', signal);
}

export function fetchMapOverview(signal: AbortSignal): Promise<MapOverview> {
  return getJson('/api/map/overview', signal);
}

export function fetchChunk(chunkX: number, chunkY: number, signal: AbortSignal): Promise<MapChunk> {
  return getJson(`/api/map/chunks/${chunkX}/${chunkY}`, signal);
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}
