import type { GameMap } from '../map/GameMap.ts';
import type { MapPlace } from '../map/mapTypes.ts';
import type { BuildingType } from './cityTypes.ts';

/** Where the corner of a building goes so that a tile is in its middle. */
export function placeAround({ x, y }: MapPlace, { size }: BuildingType): MapPlace {
  return { x: x - Math.floor(size.x / 2), y: y - Math.floor(size.y / 2) };
}

/** Why the ground does not admit a building with its corner on a tile, or `undefined` if it does. */
export function findGroundProblem(map: GameMap, type: BuildingType, corner: MapPlace): string | undefined {
  for (let y = corner.y; y < corner.y + type.size.y; y++) {
    for (let x = corner.x; x < corner.x + type.size.x; x++) {
      const tile = map.getTile(x, y);
      if (!tile) return `the tile (${x}, ${y}) is outside the map`;
      if (!type.terrains.includes(tile.terrain.id)) return `the tile (${x}, ${y}) is "${tile.terrain.id}"`;
      if (tile.resource.id !== 'none') return `the tile (${x}, ${y}) has "${tile.resource.id}"`;
    }
  }
  return undefined;
}
