import { findGroundProblem, placeAround } from '../../buildings/logic/placement.ts';
import type { BuildingType } from '../../buildings/types/buildingTypes.ts';
import type { GameMap } from '../../map/GameMap.ts';
import { GameFileError } from '../../shared/GameFileError.ts';

/** Fails if the building that every city has from the beginning does not fit in a start of the map. */
export function checkStarts(map: GameMap, firstBuilding: BuildingType): void {
  for (const start of map.starts) {
    const found = findGroundProblem(map, firstBuilding, placeAround(start, firstBuilding));
    if (!found) continue;
    const { problem, tile } = found;
    throw new GameFileError(
      `${map.id}/starts.json: "${firstBuilding.id}" does not fit at (${start.x}, ${start.y}): ` +
        `${problem} on the tile (${tile.x}, ${tile.y})`,
    );
  }
}
