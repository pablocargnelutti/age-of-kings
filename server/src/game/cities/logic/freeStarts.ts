import { getFootprint, measureGap, placeAround } from '../../buildings/logic/placement.ts';
import type { Footprint } from '../../buildings/types/buildingTypes.ts';
import type { MapPlace } from '../../map/types/mapTypes.ts';
import type { CityRules } from '../types/cityTypes.ts';

/** The starts of a map that are far enough from every city, and where nobody has built. */
export function findFreeStarts(
  starts: readonly MapPlace[],
  rules: CityRules,
  cityCenters: MapPlace[],
  buildings: Footprint[],
): MapPlace[] {
  const { firstBuilding, minDistanceBetweenCities, minGapBetweenBuildings } = rules;
  return starts.filter((start) => {
    const center = getFootprint(firstBuilding, placeAround(start, firstBuilding));
    return (
      cityCenters.every(({ x, y }) => Math.hypot(x - start.x, y - start.y) >= minDistanceBetweenCities) &&
      buildings.every((building) => measureGap(center, building) >= minGapBetweenBuildings)
    );
  });
}
