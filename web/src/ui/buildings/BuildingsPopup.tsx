import { useState } from 'react';
import type { BuildingType } from '../../api/buildingApi.ts';
import { stockAt } from '../../api/economyApi.ts';
import { drawBuildingPictures } from '../../map/buildings/buildingPictures.ts';
import type { MapAssets } from '../../map/shared/mapAssets.ts';
import { HudPopup } from '../hud/HudPopup.tsx';
import type { HudPopupProps } from '../hud/hudTypes.ts';
import { ResourceIcon } from '../resources/ResourceIcon.tsx';
import { formatDuration } from '../shared/formatDuration.ts';
import { nameOf } from '../shared/names.ts';
import { useNow } from '../shared/useNow.ts';

/** The buildings that the player can build. Choosing one closes the popup and takes it to the map. */
export function BuildingsPopup({ game, onClose }: HudPopupProps) {
  // With the effects of the research of the player.
  const types = (game.economy ?? game.world).buildingTypes.filter(({ buildable }) => buildable);
  const [pictures] = useState(() => getPictures(types, game.assets));

  const { economy } = game;
  const now = useNow(true);
  const isMissing = (resource: string, price: number) => economy !== undefined && stockAt(economy, resource, now) < price;

  /** The names of the research that the player still has to finish for something. */
  const findMissing = (requires: string[]) =>
    requires
      .filter((id) => economy !== undefined && !economy.researched.includes(id))
      .map((id) => nameOf(game.world.researchTypes, id));

  const choose = (type: BuildingType) => {
    onClose();
    game.startPlacing(type);
  };

  return (
    <HudPopup title="Buildings" onClose={onClose}>
      <ul className="building-list">
        {types.map((type) => {
          const { id, name, model, size, levels } = type;
          const { buildSeconds, cost, requires } = levels[0]!;
          const missing = findMissing(requires);
          return (
            <li key={id}>
              <button
                type="button"
                disabled={
                  !pictures.has(id) ||
                  missing.length > 0 ||
                  Object.entries(cost).some(([resource, price]) => isMissing(resource, price))
                }
                onClick={() => choose(type)}
              >
                <img src={pictures.get(id)} alt="" />
                <strong>{name}</strong>
                <span>
                  {size.x} × {size.y} tiles
                </span>
                <span>{formatDuration(buildSeconds)}</span>
                {!pictures.has(id) && <span className="is-missing">There is no model “{model}”</span>}
                {missing.length > 0 && <span className="is-missing">Needs {missing.join(', ')}</span>}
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
          );
        })}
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
