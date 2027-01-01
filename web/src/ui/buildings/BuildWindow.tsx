import { useState } from 'react';
import type { BuildingType } from '../../api/buildingApi.ts';
import { stockAt } from '../../api/economyApi.ts';
import type { GameWindowContentProps } from '../hud/hudTypes.ts';
import { Cost } from '../resources/Cost.tsx';
import { GameWindow } from '../shared/GameWindow.tsx';
import { Icon } from '../shared/Icon.tsx';
import { nameOf } from '../shared/names.ts';
import { useNow } from '../shared/useNow.ts';
import { getBuildingPictures } from './getBuildingPictures.ts';

/** The buildings that the player can build. Choosing one closes the window and takes it to the map. */
export function BuildWindow({ game, onClose }: GameWindowContentProps) {
  const { world, assets, economy } = game;
  // With the effects of the research of the player.
  const types = (economy ?? world).buildingTypes.filter(({ buildable }) => buildable);
  const [pictures] = useState(() => getBuildingPictures(world.buildingTypes, assets));
  const now = useNow(true);

  const choose = (type: BuildingType) => {
    onClose();
    game.startPlacing(type);
  };

  return (
    <GameWindow title="Build" subtitle="Choose a building, and then its place" picture={<Icon name="build" />} onClose={onClose}>
      {!economy && <p>Loading…</p>}
      {economy && (
        <ul className="picture-list">
          {types.map((type) => {
            const { id, name, model, size, levels } = type;
            const { buildSeconds, cost, requires } = levels[0]!;
            const missing = requires.filter((research) => !economy.researched.includes(research));
            const isLocked = !pictures.has(id) || missing.length > 0;
            const isPoor = Object.entries(cost).some(([resource, price]) => stockAt(economy, resource, now) < price);
            return (
              <li key={id}>
                <button
                  type="button"
                  className={`card picture-card${isLocked ? ' is-locked' : ''}`}
                  disabled={isLocked || isPoor}
                  onClick={() => choose(type)}
                >
                  <img src={pictures.get(id)} alt="" />
                  <strong>{name}</strong>
                  <small>
                    {size.x} × {size.y} tiles
                  </small>
                  {!pictures.has(id) && <span className="is-missing">There is no model “{model}”</span>}
                  {missing.length > 0 && (
                    <span className="is-missing">Needs {missing.map((research) => nameOf(world.researchTypes, research)).join(', ')}</span>
                  )}
                  <Cost cost={cost} seconds={buildSeconds} resources={world.resources} economy={economy} now={now} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </GameWindow>
  );
}
