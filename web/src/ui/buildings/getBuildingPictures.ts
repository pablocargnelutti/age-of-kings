import type { BuildingType } from '../../api/buildingApi.ts';
import { drawBuildingPictures } from '../../map/buildings/buildingPictures.ts';
import type { MapAssets } from '../../map/shared/mapAssets.ts';

let drawnPictures: Map<string, string> | undefined;

/** They are drawn only the first time, because the models do not change during the game. */
export function getBuildingPictures(types: BuildingType[], assets: MapAssets): Map<string, string> {
  drawnPictures ??= drawBuildingPictures(types, assets);
  return drawnPictures;
}
