import { useState } from 'react';
import { stockAt } from '../../api/cityApi.ts';
import { drawBuildingPictures } from '../../map/buildingPictures.ts';
import type { MapAssets } from '../../map/mapAssets.ts';
import { buildingName } from '../buildingTexts.ts';
import { formatDuration } from '../formatDuration.ts';
import { ResourceIcon, resourceName } from '../resourceTexts.tsx';
import { useNow } from '../useNow.ts';
import { HudPopup } from './HudPopup.tsx';
import type { HudPopupProps } from './hudTypes.ts';

/** The buildings that the player can build. Choosing one closes the popup and takes it to the map. */
export function BuildingsPopup({ game, onClose }: HudPopupProps) {
  const types = game.world.buildingTypes.filter(({ buildable }) => buildable);
  const [pictures] = useState(() => getPictures(types.map(({ id }) => id), game.assets));

  const { economy } = game;
  const now = useNow(true);
  const isMissing = (resource: string, price: number) => economy !== undefined && stockAt(economy, resource, now) < price;

  const choose = (typeId: string) => {
    onClose();
    game.startPlacing(typeId);
  };

  return (
    <HudPopup title="Buildings" onClose={onClose}>
      <ul className="building-list">
        {types.map(({ id, size, buildSeconds, cost }) => (
          <li key={id}>
            <button
              type="button"
              disabled={Object.entries(cost).some(([resource, price]) => isMissing(resource, price))}
              onClick={() => choose(id)}
            >
              <img src={pictures.get(id)} alt="" />
              <strong>{buildingName(id)}</strong>
              <span>
                {size.x} × {size.y} tiles
              </span>
              <span>{formatDuration(buildSeconds)}</span>
              <span className="cost">
                {Object.entries(cost).map(([resource, price]) => (
                  <span key={resource} className={isMissing(resource, price) ? 'is-missing' : undefined}>
                    <ResourceIcon resourceId={resource} />
                    {price} {resourceName(resource).toLowerCase()}
                  </span>
                ))}
                {Object.keys(cost).length === 0 && 'Free'}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </HudPopup>
  );
}

let drawnPictures: Map<string, string> | undefined;

/** They are drawn only the first time, because the models do not change during the game. */
function getPictures(typeIds: string[], assets: MapAssets): Map<string, string> {
  drawnPictures ??= drawBuildingPictures(typeIds, assets);
  return drawnPictures;
}
