import { readFile } from 'node:fs/promises';
import { MapError } from './MapError.ts';
import type { Passability, Resource, Terrain } from './mapTypes.ts';

/** Contents of `map.json`. Layer values are file names inside the map folder. */
export interface MapDefinition {
  name: string;
  layers: {
    terrain: string;
    passability: string;
    resources: string;
    elevation?: string;
  };
  /** Elevation of black and white in the elevation layer. Required when there is one. */
  elevationRange?: { min: number; max: number };
}

export async function readMapDefinition(file: string): Promise<MapDefinition> {
  const map = asObject(await readJson(file), file);
  const layers = asObject(map.layers, `${file}: "layers"`);

  const definition: MapDefinition = {
    name: asString(map.name, `${file}: "name"`),
    layers: {
      terrain: asString(layers.terrain, `${file}: "layers.terrain"`),
      passability: asString(layers.passability, `${file}: "layers.passability"`),
      resources: asString(layers.resources, `${file}: "layers.resources"`),
    },
  };

  if (layers.elevation !== undefined) {
    const range = asObject(map.elevationRange, `${file}: "elevationRange"`);
    definition.layers.elevation = asString(layers.elevation, `${file}: "layers.elevation"`);
    definition.elevationRange = {
      min: asNumber(range.min, `${file}: "elevationRange.min"`),
      max: asNumber(range.max, `${file}: "elevationRange.max"`),
    };
  }
  return definition;
}

/** `passabilities` are the ones that a terrain can name. */
export async function readTerrains(file: string, passabilities: Passability[]): Promise<Terrain[]> {
  const knownIds = new Set(passabilities.map(({ id }) => id));
  const entries = await readPalette(file);
  return entries.map(({ entry, id, color }) => ({
    id,
    color,
    elevation: asNumber(entry.elevation, `${file}: "elevation" of "${id}"`),
    passability: asKnownIds(entry.passability, knownIds, `${file}: "passability" of "${id}"`),
  }));
}

export async function readPassabilities(file: string): Promise<Passability[]> {
  const entries = await readPalette(file);
  return entries.map(({ entry, id, color }) => ({
    id,
    color,
    land: asBoolean(entry.land, `${file}: "land" of "${id}"`),
    ship: asBoolean(entry.ship, `${file}: "ship" of "${id}"`),
  }));
}

export async function readResources(file: string): Promise<Resource[]> {
  const entries = await readPalette(file);
  return entries.map(({ id, color }) => ({ id, color }));
}

/** Reads a list of entries that each have a unique id and a unique color. */
async function readPalette(file: string) {
  const list = await readJson(file);
  if (!Array.isArray(list) || list.length === 0 || list.length > 256) {
    throw new MapError(`${file}: must be a list of 1 to 256 entries`);
  }

  const seen = new Set<string>();
  return list.map((item: unknown, index) => {
    const entry = asObject(item, `${file}: entry ${index}`);
    const id = asString(entry.id, `${file}: "id" of entry ${index}`);
    const color = asString(entry.color, `${file}: "color" of "${id}"`).toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(color)) {
      throw new MapError(`${file}: "color" of "${id}" must look like #60B040`);
    }
    for (const value of [id, color]) {
      if (seen.has(value)) throw new MapError(`${file}: "${value}" is repeated`);
      seen.add(value);
    }
    return { entry, id, color };
  });
}

async function readJson(file: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (cause) {
    const reason = cause instanceof SyntaxError ? `invalid JSON, ${cause.message}` : 'cannot read the file';
    throw new MapError(`${file}: ${reason}`, { cause });
  }
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new MapError(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value === '') throw new MapError(`${label} must be a text`);
  return value;
}

function asNumber(value: unknown, label: string): number {
  if (typeof value !== 'number') throw new MapError(`${label} must be a number`);
  return value;
}

function asBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') throw new MapError(`${label} must be true or false`);
  return value;
}

function asKnownIds(value: unknown, knownIds: Set<string>, label: string): string[] {
  if (!Array.isArray(value) || value.length === 0) throw new MapError(`${label} must be a list of ids`);
  return value.map((item: unknown) => {
    const id = asString(item, label);
    if (!knownIds.has(id)) throw new MapError(`${label} has the unknown id "${id}"`);
    return id;
  });
}
