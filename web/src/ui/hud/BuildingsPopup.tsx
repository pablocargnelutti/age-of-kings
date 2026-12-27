import { useState } from 'react';
import { type BuildingType, stockAt } from '../../api/cityApi.ts';
import { drawBuildingPictures } from '../../map/buildingPictures.ts';
import type { MapAssets } from '../../map/mapAssets.ts';
import { formatDuration } from '../formatDuration.ts';
import { nameOf } from '../names.ts';
import { ResourceIcon } from '../ResourceIcon.tsx';
import { useNow } from '../useNow.ts';
import { HudPopup } from './HudPopup.tsx';
import type { HudPopupProps } from './hudTypes.ts';

/** The buildings that the player can build. Choosing one closes the popup and takes it to the map. */
export function BuildingsPopup({ game, onClose }: HudPopupProps) {
  const types = game.world.buildingTypes.filter(({ buildable }) => buildable);
  const [pictures] = useState(() => getPictures(types, game.assets));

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
        {types.map(({ id, name, model, size, buildSeconds, cost }) => (
          <li key={id}>
            <button
              type="button"
              disabled={!pictures.has(id) || Object.entries(cost).some(([resource, price]) => isMissing(resource, price))}
              onClick={() => choose(id)}
            >
              <img src={pictures.get(id)} alt="" />
              <strong>{name}</strong>
              <span>
                {size.x} × {size.y} tiles
              </span>
              <span>{formatDuration(buildSeconds)}</span>
              {!pictures.has(id) && <span className="is-missing">There is no model “{model}”</span>}
              <span className="cost">
                {Object.entries(cost).map(([resource, price]) => (
                  <span key={resource} className={isMissing(resource, price) ? 'is-missing' : undefined}>
                    <ResourceIcon resources={game.world.resources} id={resource} />
                    {price} {nameOf(game.world.resources, resource).toLowerCase()}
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
function getPictures(types: BuildingType[], assets: MapAssets): Map<string, string> {
  drawnPictures ??= drawBuildingPictures(types, assets);
  return drawnPictures;
}
