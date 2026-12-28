import type { ItemType } from '../../api/itemApi.ts';
import { drawItemPictures } from '../../map/items/itemPictures.ts';
import type { MapAssets } from '../../map/shared/mapAssets.ts';

let drawnPictures: Map<string, string> | undefined;

/** They are drawn only the first time, because the models do not change during the game. */
export function getItemPictures(types: ItemType[], assets: MapAssets): Map<string, string> {
  drawnPictures ??= drawItemPictures(types, assets);
  return drawnPictures;
}
