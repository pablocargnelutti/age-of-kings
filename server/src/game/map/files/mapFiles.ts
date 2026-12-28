import { GameFileError } from '../../shared/GameFileError.ts';
import { asBoolean, asKnownIds, asList, asNumber, asObject, asString, asWholeNumber, readJson } from '../../shared/jsonFile.ts';
import type { MapPlace, Passability, Resource, Terrain } from '../types/mapTypes.ts';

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

/** The places where a city can appear. */
export async function readStarts(file: string): Promise<MapPlace[]> {
  return asList(await readJson(file), `${file}:`).map((item, index) => {
    const start = asObject(item, `${file}: entry ${index}`);
    return {
      x: asWholeNumber(start.x, `${file}: "x" of entry ${index}`),
      y: asWholeNumber(start.y, `${file}: "y" of entry ${index}`),
    };
  });
}

/** Reads a list of entries that each have a unique id and a unique color. */
async function readPalette(file: string) {
  const list = await readJson(file);
  if (!Array.isArray(list) || list.length === 0 || list.length > 256) {
    throw new GameFileError(`${file}: must be a list of 1 to 256 entries`);
  }

  const seen = new Set<string>();
  return list.map((item: unknown, index) => {
    const entry = asObject(item, `${file}: entry ${index}`);
    const id = asString(entry.id, `${file}: "id" of entry ${index}`);
    const color = asString(entry.color, `${file}: "color" of "${id}"`).toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(color)) {
      throw new GameFileError(`${file}: "color" of "${id}" must look like #60B040`);
    }
    for (const value of [id, color]) {
      if (seen.has(value)) throw new GameFileError(`${file}: "${value}" is repeated`);
      seen.add(value);
    }
    return { entry, id, color };
  });
}
